import { type Database, crawlerLogger as logger, schema } from "@seedbook/database";
import { and, eq, lt, or, sql } from "drizzle-orm";
import { dueToday, slotKey } from "./slots";

/**
 * 스케줄러 작업 실패를 운영자에게 알린다 (슬랙 Incoming Webhook, `SLACK_ALERT_WEBHOOK_URL`).
 *
 * - 실패가 확정될 때만 보낸다: 같은 날 다시 돌기까지 다 실패해 포기했을 때(`failed`), 또는 끝나 있어야 할 시각
 *   (작업 시각 + `OVERDUE_AFTER_MS`, `/api/health/deep` 과 같은 기준)이 지났는데 `done` 이 아닐 때(`checkOverdue` —
 *   서버가 그 시간대에 꺼져 있었거나 작업이 멈춘 경우). 둘 다 같은 시간대면 한 번만 보낸다.
 * - 한 번만: `job_run` 에 `alert:<작업>` 행(같은 slot)을 잡은 쪽만 보낸다 — 서버가 다시 뜨거나 둘 떠도 한 번이다.
 *   상태는 `running`(보내는 중) → `done`(보냄) / `failed`(못 보냄, 다음 확인 때 다시) → `recovered`(회복 알림 보냄).
 *   DB 를 못 쓰면(그 자체가 실패 원인일 수 있다) 이 프로세스 안에서만 한 번으로 막고 보낸다.
 * - 회복: 알렸던 작업이 다시 `done` 으로 끝나면 회복 알림을 한 번 보낸다 (`succeeded`).
 * - 메시지에는 작업 이름·시간대·오류 요약만 넣는다 (주소는 `<url>` 로 가린다). 사용자 정보·비밀은 넣지 않는다.
 * - URL 이 없으면(dev 기본) 로그만 남긴다. 보내기는 타임아웃이 있고 실패해도 던지지 않는다 — 작업 결과와 무관하다.
 */

/** 작업 시각에서 이만큼 지나도 `done` 이 아니면 늦은 것으로 본다 — 다시 돌기(최대 ~1시간)까지 넉넉히. */
export const OVERDUE_AFTER_MS = 3 * 60 * 60 * 1000;
export const SLACK_TIMEOUT_MS = 5_000;
/** `running` 으로 남은 알림 행(보내다 프로세스가 죽음)을 다시 잡을 수 있게 되는 시간. */
const STUCK_SENDING_MS = 60_000;
const ERROR_SUMMARY_LENGTH = 300;

/** 메시지 하나를 보낸다. 보냈으면 true. 던지지 않는다. */
export type AlertSender = (text: string) => Promise<boolean>;

type Fetch = (url: string, init: RequestInit) => Promise<Response>;

/** `SLACK_ALERT_WEBHOOK_URL` 로 보내는 sender. 값이 없으면 null. */
export function slackSenderFromEnv(
  env: Record<string, string | undefined> = process.env,
  fetchImpl: Fetch = fetch,
  timeoutMs = SLACK_TIMEOUT_MS
): AlertSender | null {
  const url = env.SLACK_ALERT_WEBHOOK_URL?.trim();
  if (!url) return null;
  return async (text) => {
    try {
      const response = await fetchImpl(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text }),
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!response.ok) {
        logger.warn("slack alert not sent", { status: response.status });
        return false;
      }
      return true;
    } catch (e) {
      // 오류 문구에 주소가 섞일 수 있어 이름만 남긴다.
      logger.warn("slack alert not sent", { error: e instanceof Error ? e.name : "unknown" });
      return false;
    }
  };
}

/** 오류 문구를 첫 줄·짧게 줄이고 주소(연결 문자열 포함)를 가린다. */
export function summarizeError(error: string | null | undefined): string {
  if (!error) return "(no error recorded)";
  const firstLine = error.split("\n", 1)[0] ?? "";
  const masked = firstLine.replace(/[a-z][a-z0-9+.-]*:\/\/\S+/gi, "<url>");
  return masked.length > ERROR_SUMMARY_LENGTH
    ? `${masked.slice(0, ERROR_SUMMARY_LENGTH)}…`
    : masked;
}

/** `YYYY-MM-DD HH:MM` (KST) 시간대의 시작 시각. */
function slotStart(slot: string): Date {
  return new Date(`${slot.replace(" ", "T")}:00+09:00`);
}

const alertJob = (job: string) => `alert:${job}`;

export interface JobAlerts {
  /** 다시 돌기까지 다 실패해 그 날 포기한 시간대. */
  failed(job: string, slot: string): Promise<void>;
  /** 오늘 끝나 있어야 할 시각이 지났는데 `done` 이 아닌 시간대를 알린다. */
  checkOverdue(jobs: readonly { name: string; at: string }[], now: Date): Promise<void>;
  /** 시간대가 `done` 으로 끝났을 때 — 알렸던 회차가 남아 있으면 회복 알림. */
  succeeded(job: string, slot: string): Promise<void>;
}

export interface JobAlertsOptions {
  db: Database;
  /** null 이면 보내지 않고 로그만. */
  send: AlertSender | null;
  now?: () => Date;
}

export function createJobAlerts({ db, send, now = () => new Date() }: JobAlertsOptions): JobAlerts {
  /** DB 를 못 쓸 때의 마지막 방어 — 이 프로세스에서 보낸 시간대. */
  const sentHere = new Set<string>();

  /** 이 시간대 알림을 보낼 차례를 잡는다. 이미 보냈거나 다른 쪽이 보내는 중이면 false. */
  async function claim(job: string, slot: string): Promise<boolean> {
    const at = now();
    const rows = await db
      .insert(schema.jobRun)
      .values({ job: alertJob(job), slot, status: "running", attempts: 1, startedAt: at })
      .onConflictDoUpdate({
        target: [schema.jobRun.job, schema.jobRun.slot],
        set: { status: "running", attempts: sql`${schema.jobRun.attempts} + 1`, startedAt: at },
        setWhere: or(
          eq(schema.jobRun.status, "failed"),
          and(
            eq(schema.jobRun.status, "running"),
            lt(schema.jobRun.startedAt, new Date(at.getTime() - STUCK_SENDING_MS))
          )
        ),
      })
      .returning({ slot: schema.jobRun.slot });
    return rows.length > 0;
  }

  async function finish(job: string, slot: string, sent: boolean): Promise<void> {
    await db
      .update(schema.jobRun)
      .set({ status: sent ? "done" : "failed", finishedAt: now() })
      .where(and(eq(schema.jobRun.job, alertJob(job)), eq(schema.jobRun.slot, slot)));
  }

  async function alertOnce(job: string, slot: string, text: string): Promise<void> {
    const key = `${job} ${slot}`;
    if (sentHere.has(key)) return;
    if (send === null) {
      logger.warn(`job alert not sent (SLACK_ALERT_WEBHOOK_URL unset): ${text}`);
      sentHere.add(key);
      return;
    }
    let recorded = true;
    try {
      if (!(await claim(job, slot))) {
        sentHere.add(key);
        return;
      }
    } catch (e) {
      recorded = false;
      logger.error(`job alert: could not record ${job} ${slot} — sending anyway`, {
        error: summarizeError(String(e)),
      });
    }
    const sent = await send(text);
    if (sent) sentHere.add(key);
    if (recorded) await finish(job, slot, sent);
  }

  async function failedRunError(job: string, slot: string): Promise<string | null> {
    const [row] = await db
      .select({ error: schema.jobRun.error })
      .from(schema.jobRun)
      .where(and(eq(schema.jobRun.job, job), eq(schema.jobRun.slot, slot)));
    return row?.error ?? null;
  }

  async function guarded(what: string, task: () => Promise<void>): Promise<void> {
    try {
      await task();
    } catch (e) {
      logger.error(`job alert ${what} failed`, { error: summarizeError(String(e)) });
    }
  }

  return {
    failed: (job, slot) =>
      guarded("failed", async () => {
        let error: string | null = null;
        try {
          error = await failedRunError(job, slot);
        } catch {
          error = "could not read job_run (database unreachable?)";
        }
        await alertOnce(
          job,
          slot,
          `:rotating_light: [seedbook] ${job} ${slot} KST failed after all retries today.\nError: ${summarizeError(error)}`
        );
      }),

    checkOverdue: (jobs, at) =>
      guarded("overdue check", async () => {
        for (const job of dueToday(jobs, at)) {
          const slot = slotKey(at, job.at);
          if (slotStart(slot).getTime() + OVERDUE_AFTER_MS > at.getTime()) continue;
          const [row] = await db
            .select({ status: schema.jobRun.status, error: schema.jobRun.error })
            .from(schema.jobRun)
            .where(and(eq(schema.jobRun.job, job.name), eq(schema.jobRun.slot, slot)));
          if (row?.status === "done") continue;
          const state = row ? `still ${row.status}` : "never started";
          const detail = row?.status === "failed" ? `\nError: ${summarizeError(row.error)}` : "";
          await alertOnce(
            job.name,
            slot,
            `:rotating_light: [seedbook] ${job.name} ${slot} KST is not done ${OVERDUE_AFTER_MS / 3_600_000}h after its start (${state}).${detail}`
          );
        }
      }),

    succeeded: (job, slot) =>
      guarded("recovery", async () => {
        const recovered = await db
          .update(schema.jobRun)
          .set({ status: "recovered", finishedAt: now() })
          .where(and(eq(schema.jobRun.job, alertJob(job)), eq(schema.jobRun.status, "done")))
          .returning({ slot: schema.jobRun.slot });
        if (recovered.length === 0) return;
        const alerted = recovered
          .map((row) => row.slot)
          .sort()
          .join(", ");
        const text = `:white_check_mark: [seedbook] ${job} ${slot} KST is done — recovered (alerted: ${alerted}).`;
        if (send === null) {
          logger.info(`job recovery alert not sent (SLACK_ALERT_WEBHOOK_URL unset): ${text}`);
          return;
        }
        await send(text);
      }),
  };
}
