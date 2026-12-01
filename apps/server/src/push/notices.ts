import { randomUUID } from "node:crypto";
import { type CopyIssue, lintCopy } from "@seedbook/copy/rules";
import { type Database, type PushSender, schema } from "@seedbook/database";
import { NOTICE_KIND, noticeUrl } from "@seedbook/domain/notifications";
import { desc, eq, sql } from "drizzle-orm";

/**
 * 공지 — 운영자가 내는 알림 (`notice` 표, 운영 명령 `notice:publish`·`notice:list`·`notice:delete`). 사용자마다
 * 행을 복사하지 않는다: 가입한 뒤 낸 공지가 모든 사용자(local·cloud)의 알림함에 보이고(`notification-inbox.ts`),
 * 읽음은 `notice_read`. 푸시로도 내면 공지를 등록한 기기(`push_device.kinds` 의 `notice`)에 보낸다 — 알림 권한이
 * 있는 cloud 모드 기기다 (local 모드 기기는 등록하지 않아 알림함에서만 본다). 공지 푸시는 자산 알림의 하루 1건 묶음과 따로 센다.
 */

/** 공지 제목·본문 최대 길이. */
export const NOTICE_TITLE_MAX = 100;
export const NOTICE_BODY_MAX = 2000;
/** 푸시에 싣는 본문 길이 (APNs 페이로드는 4KB — 전문은 알림함에서). */
const PUSH_BODY_MAX = 180;

/** 푸시 본문 — 줄바꿈을 한 칸으로, 길면 줄여서. */
export function noticePushBody(body: string): string {
  const flat = body.replace(/\s+/g, " ").trim();
  return flat.length > PUSH_BODY_MAX ? `${flat.slice(0, PUSH_BODY_MAX - 1)}…` : flat;
}

export interface NoticeInput {
  title: string;
  /** 줄바꿈으로 문단을 나눌 수 있다 (알림함에서 그대로 보인다). */
  body: string;
  /** 눌렀을 때 브라우저로 열 https 주소. */
  url: string | null;
  /** 공지를 등록한 기기에 푸시로도 보낸다. */
  push: boolean;
}

/**
 * 공지 문구 검사 — 앱 문구와 같은 규칙(`@seedbook/copy/rules`). 공지는 카탈로그가 아닌 데이터지만 사용자에게 보이는
 * 글이라 같은 선을 지킨다: 서비스 이름 "씨드북", 사고팔라고 권하거나 수익을 약속하는 말 금지 (푸시로 내면 사고파는 말
 * 자체 금지 — 푸시 문구와 같다). 본문은 줄마다 본다 (줄바꿈은 공지 본문에서 된다). `error` 가 있으면 내지 않는다.
 */
export function checkNotice(input: NoticeInput): CopyIssue[] {
  const section = input.push ? "push" : "home";
  const catalog: Record<string, string> = { [`${section}_notice_title`]: input.title };
  input.body
    .split("\n")
    .filter((line) => line.trim().length > 0)
    .forEach((line, i) => {
      catalog[`${section}_notice_body${i + 1}`] = line;
    });
  const issues = lintCopy(catalog);
  if (input.body.trim().length === 0) {
    issues.push({
      key: `${section}_notice_body`,
      rule: "format",
      severity: "error",
      message: "empty body",
    });
  }
  if (input.title.length > NOTICE_TITLE_MAX) {
    issues.push({
      key: `${section}_notice_title`,
      rule: "length",
      severity: "error",
      message: `title is ${input.title.length} chars (max ${NOTICE_TITLE_MAX})`,
    });
  }
  if (input.body.length > NOTICE_BODY_MAX) {
    issues.push({
      key: `${section}_notice_body`,
      rule: "length",
      severity: "error",
      message: `body is ${input.body.length} chars (max ${NOTICE_BODY_MAX})`,
    });
  }
  if (input.url !== null && noticeUrl(input.url) === null) {
    issues.push({
      key: `${section}_notice_url`,
      rule: "format",
      severity: "error",
      message: `url must be an https address: ${input.url}`,
    });
  }
  return issues;
}

export interface PublishedNotice {
  id: string;
  /** 푸시를 보낸 기기 수. */
  sent: number;
  /** 푸시를 보내지 못한 기기 수. */
  failed: number;
  /** 더는 유효하지 않아 지운 기기 수. */
  removedDevices: number;
}

/**
 * 공지를 낸다 (검사는 `checkNotice` 로 먼저). `push` 면 `sender` 로 공지를 등록한 모든 기기에 보낸다 — 기록을 먼저
 * 남기고 보낸다 (중간에 실패해도 알림함에는 있다).
 */
export async function publishNotice(
  db: Database,
  input: NoticeInput,
  options: { now: Date; sender: PushSender | null; id?: string }
): Promise<PublishedNotice> {
  if (input.push && options.sender === null) throw new Error("push needs a sender");
  const id = options.id ?? randomUUID();
  await db.insert(schema.notice).values({
    id,
    title: input.title,
    body: input.body,
    url: input.url,
    push: input.push,
    publishedAt: options.now,
    createdAt: options.now,
  });
  const result: PublishedNotice = { id, sent: 0, failed: 0, removedDevices: 0 };
  if (!input.push || options.sender === null) return result;

  const d = schema.pushDevice;
  const devices = await db
    .select({ token: d.token, appId: d.appId, environment: d.environment })
    .from(d)
    .where(sql`${NOTICE_KIND} = ANY(${d.kinds})`);
  for (const device of devices) {
    const outcome = await options.sender.send(device, {
      title: input.title,
      body: noticePushBody(input.body),
      data: { kind: NOTICE_KIND, noticeId: id },
    });
    if (outcome === "sent") result.sent += 1;
    else if (outcome === "failed") result.failed += 1;
    else {
      await db.delete(d).where(eq(d.token, device.token));
      result.removedDevices += 1;
    }
  }
  await db.update(schema.notice).set({ pushedAt: new Date() }).where(eq(schema.notice.id, id));
  return result;
}

export interface NoticeSummary {
  id: string;
  title: string;
  publishedAt: Date;
  push: boolean;
  /** 읽은 사용자 수. */
  reads: number;
}

/** 최근 공지 (새것부터). */
export async function listNotices(db: Database, limit = 20): Promise<NoticeSummary[]> {
  const n = schema.notice;
  const r = schema.noticeRead;
  return db
    .select({
      id: n.id,
      title: n.title,
      publishedAt: n.publishedAt,
      push: n.push,
      reads: sql<number>`(select count(*)::int from ${r} where ${r.noticeId} = ${n.id})`,
    })
    .from(n)
    .orderBy(desc(n.publishedAt))
    .limit(limit);
}

/** 공지를 지운다 — 모든 알림함에서 사라진다 (읽음 기록도). 지웠으면 true. 이미 보낸 푸시는 되돌릴 수 없다. */
export async function deleteNotice(db: Database, id: string): Promise<boolean> {
  const rows = await db
    .delete(schema.notice)
    .where(eq(schema.notice.id, id))
    .returning({ id: schema.notice.id });
  return rows.length > 0;
}
