import {
  apnsConfigFromEnv,
  backfillDriftLines,
  createApnsSender,
  type Database,
  type PushSender,
  recordDailyValueRecords,
  scrubPersonalInfo,
  sendNotifications,
  syncStockList,
  syncStockPrices,
} from "@seedbook/database";
import { pruneLegalDocuments } from "@seedbook/database/legal/prune";
import { LegalPublishError, publishLegalDocuments } from "@seedbook/database/legal/publish";
import {
  type MigrateOptions,
  migrationUrlFromEnv,
  runMigrations,
} from "@seedbook/database/migrate";
import { LEGAL_DOCUMENT_VERSIONS } from "@seedbook/domain/legal";
import { isQuietHour } from "@seedbook/domain/notifications";
import {
  checkNotice,
  deleteNotice,
  listNotices,
  type NoticeInput,
  publishNotice,
} from "@server/push/notices";
import { runOnce } from "@server/scheduler/job-run";
import type { ScheduledJob } from "@server/scheduler/jobs";
import { jobsFromEnv } from "@server/scheduler/scheduler";
import { slotDate, slotKey } from "@server/scheduler/slots";

/**
 * 서버 운영 명령 — 예전 stock-crawler 의 수동 실행(`crawl:*`·`snapshot:values`·`send-notifications`)과
 * `docker compose exec stock-crawler pnpm … db:*` 로 돌리던 스크립트를 서버 코드 하나로 모았다.
 *
 *   운영: docker compose exec web node apps/server/dist/cli.js <명령> [인자…]
 *   dev:  pnpm --filter @seedbook/server cli <명령> [인자…]     (슬롯 DB, `pnpm job <작업>` 은 `job` 의 줄임)
 *
 * 운영 이미지에는 node_modules·tsx 가 없다 — 이 파일은 서버와 같이 `dist/cli.js` 로 묶인다 (`vite.build.config.ts`).
 */

export const USAGE = `usage: cli <command> [args]

  job <name> [--slot "YYYY-MM-DD HH:MM"]   run a scheduler job once for a slot (default: today's), recorded in job_run
                                           names: stock-list (06:00), daily-close (16:30), value-records (23:59 daily)
  crawl:stocks                             sync the stock list (Naver)
  crawl:prices [YYYY-MM-DD]                fetch daily prices (default: today, KST)
  snapshot:values [YYYY-MM-DD]             record the day's account and portfolio values (auto lines)
  notify [YYYY-MM-DD]                      send the daily push notifications (APNs keys required)
  migrate                                  apply drizzle migrations (the server also does this on start)
  backfill:scrub-personal-info             one-off: scrub stored OAuth tokens, session IPs
  backfill:drift-lines [--dry-run]         one-off: write the old server drift days as drift lines in the portfolio records
  legal:publish [--allow-short-notice]     publish the legal document versions in the repo
  legal:prune [--apply]                    pre-launch only: list (or with --apply delete) published legal
                                           versions that differ from the repo and the consents to them
  notice:publish --title <t> --body <b> [--url https://…] [--push] [--allow-night] [--dry-run]
                                           publish a notice to every user's inbox (local and cloud),
                                           \\n in the body is a line break;
                                           --push also sends it to devices registered for notices
                                           (APNs keys required, refused 21~08 KST unless --allow-night)
  notice:list                              list recent notices
  notice:delete <id>                       remove a notice from every inbox (sent pushes stay)`;

export interface CliDeps {
  db: Database;
  env: Record<string, string | undefined>;
  now: () => Date;
  /** `packages/database/migrations` */
  migrationsFolder: string;
  out: (line: string) => void;
  jobs?: readonly ScheduledJob[];
  migrate?: (options: MigrateOptions) => Promise<void>;
  /** 공지 푸시 발송기 (기본: env 의 APNs 키, 없으면 null). */
  pushSender?: () => PushSender | null;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const SLOT = /^\d{4}-\d{2}-\d{2} ([01]\d|2[0-3]):[0-5]\d$/;

class UsageError extends Error {}

function optionalDate(arg: string | undefined): string | undefined {
  if (arg === undefined) return undefined;
  if (!DATE.test(arg)) throw new UsageError(`date must be YYYY-MM-DD: ${arg}`);
  return arg;
}

function flagValue(args: string[], flag: string): string | undefined {
  const index = args.indexOf(flag);
  if (index === -1) return undefined;
  const value = args[index + 1];
  if (value === undefined) throw new UsageError(`${flag} needs a value`);
  return value;
}

/** 명령 하나를 돌리고 종료 코드를 돌려준다 (0 성공, 1 실패, 2 잘못 부름). */
export async function runCli(args: string[], deps: CliDeps): Promise<number> {
  const [command, ...rest] = args;
  try {
    switch (command) {
      case "job":
        return await runJobCommand(rest, deps);
      case "crawl:stocks":
        await syncStockList();
        return 0;
      case "crawl:prices": {
        const date = optionalDate(rest[0]);
        await syncStockPrices(date === undefined ? undefined : new Date(date));
        return 0;
      }
      case "snapshot:values":
        return (await recordDailyValueRecords(optionalDate(rest[0]))) ? 0 : 1;
      case "notify":
        return (await sendNotifications(optionalDate(rest[0]))) ? 0 : 1;
      case "migrate":
        await (deps.migrate ?? runMigrations)({
          url: migrationUrlFromEnv(deps.env),
          migrationsFolder: deps.migrationsFolder,
          log: (message) => deps.out(`migrate: ${message}`),
        });
        return 0;
      case "backfill:drift-lines":
        deps.out(
          `drift lines: ${JSON.stringify(await backfillDriftLines(deps.db, { dryRun: rest.includes("--dry-run") }))}`
        );
        return 0;
      case "backfill:scrub-personal-info":
        deps.out(`personal info scrubbed: ${JSON.stringify(await scrubPersonalInfo(deps.db))}`);
        return 0;
      case "legal:publish": {
        const result = await publishLegalDocuments(deps.db, LEGAL_DOCUMENT_VERSIONS, {
          now: deps.now(),
          allowShortNotice: rest.includes("--allow-short-notice"),
        });
        deps.out(`published: ${result.published.join(", ") || "(none)"}`);
        deps.out(`unchanged: ${result.unchanged.join(", ") || "(none)"}`);
        return 0;
      }
      case "legal:prune": {
        const result = await pruneLegalDocuments(deps.db, LEGAL_DOCUMENT_VERSIONS, {
          apply: rest.includes("--apply"),
        });
        const verb = result.applied ? "removed" : "would remove (dry run, pass --apply)";
        deps.out(`${verb} versions: ${result.versions.join(", ") || "(none)"}`);
        const consents = Object.entries(result.consents).map(([key, n]) => `${key}=${n}`);
        deps.out(`${verb} consents: ${consents.join(", ") || "(none)"}`);
        deps.out(`kept versions: ${result.kept.join(", ") || "(none)"}`);
        return 0;
      }
      case "notice:publish":
        return await runNoticePublish(rest, deps);
      case "notice:list": {
        for (const notice of await listNotices(deps.db)) {
          const push = notice.push ? " push" : "";
          deps.out(
            `${notice.id}  ${notice.publishedAt.toISOString()}${push}  reads=${notice.reads}  ${notice.title}`
          );
        }
        return 0;
      }
      case "notice:delete": {
        const id = rest[0];
        if (!id) throw new UsageError("notice:delete needs an id");
        const deleted = await deleteNotice(deps.db, id);
        deps.out(deleted ? `deleted: ${id}` : `no notice: ${id}`);
        return deleted ? 0 : 1;
      }
      default:
        throw new UsageError(command === undefined ? "no command" : `unknown command: ${command}`);
    }
  } catch (e) {
    if (e instanceof UsageError) {
      deps.out(`${e.message}\n\n${USAGE}`);
      return 2;
    }
    if (e instanceof LegalPublishError) {
      deps.out(e.message);
      return 1;
    }
    throw e;
  }
}

async function runJobCommand(args: string[], deps: CliDeps): Promise<number> {
  const [name, ...flags] = args;
  const jobs = deps.jobs ?? jobsFromEnv(deps.env);
  const job = jobs.find((candidate) => candidate.name === name);
  if (!job) {
    throw new UsageError(`job must be one of ${jobs.map((j) => j.name).join(", ")}: ${name}`);
  }
  const slot = flagValue(flags, "--slot") ?? slotKey(deps.now(), job.at);
  if (!SLOT.test(slot)) throw new UsageError(`--slot must be "YYYY-MM-DD HH:MM": ${slot}`);

  const outcome = await runOnce(
    deps.db,
    { job: job.name, slot },
    () => job.run(slotDate(slot)),
    deps.now
  );
  deps.out(`job ${job.name} ${slot}: ${outcome}`);
  if (outcome === "already-done") {
    deps.out("already done for this slot — pass another --slot, or run the steps directly");
  }
  return outcome === "failed" || outcome === "locked" ? 1 : 0;
}

function defaultPushSender(env: Record<string, string | undefined>): PushSender | null {
  const config = apnsConfigFromEnv(env);
  return config ? createApnsSender(config) : null;
}

async function runNoticePublish(args: string[], deps: CliDeps): Promise<number> {
  const title = flagValue(args, "--title");
  // 셸·pnpm 을 거치며 줄바꿈이 글자 `\n` 으로 올 수 있다 — 본문의 `\n` 은 줄바꿈으로 읽는다.
  const body = flagValue(args, "--body")?.replaceAll("\\n", "\n");
  if (title === undefined || body === undefined) {
    throw new UsageError("notice:publish needs --title and --body");
  }
  const input: NoticeInput = {
    title,
    body,
    url: flagValue(args, "--url") ?? null,
    push: args.includes("--push"),
  };
  const issues = checkNotice(input);
  for (const issue of issues) deps.out(`${issue.severity}: ${issue.key} — ${issue.message}`);
  if (issues.some((issue) => issue.severity === "error")) {
    deps.out("not published: fix the errors above");
    return 1;
  }
  const now = deps.now();
  if (input.push && isQuietHour(now) && !args.includes("--allow-night")) {
    deps.out(
      "not published: no pushes 21~08 KST — publish later, without --push, or --allow-night"
    );
    return 1;
  }
  if (args.includes("--dry-run")) {
    deps.out(`dry run: ok (${input.push ? "inbox + push" : "inbox only"})`);
    return 0;
  }
  const sender = input.push ? (deps.pushSender ?? (() => defaultPushSender(deps.env)))() : null;
  if (input.push && sender === null) {
    deps.out("not published: APNs keys are missing — publish without --push");
    return 1;
  }
  try {
    const result = await publishNotice(deps.db, input, { now, sender });
    deps.out(`published: ${result.id}`);
    if (input.push) {
      deps.out(
        `push: sent ${result.sent}, failed ${result.failed}, removed devices ${result.removedDevices}`
      );
    }
    return 0;
  } finally {
    sender?.close();
  }
}
