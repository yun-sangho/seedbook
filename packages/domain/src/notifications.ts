/**
 * 알림 규칙 (서버·앱 공용). 세 종류 모두 서버가 평일 장 마감 뒤 그날 종가로 판단해 푸시로 보낸다 (서버 스케줄러의
 * 장 마감 작업, `packages/database/src/push/`). 앱이 꺼져 있어도 오고, 기기 로컬 예약은 없다.
 *
 * - `goal` (목표 도달): 앱과 같은 성장 조건(`plant-goal-check.ts`)으로 다음 목표에 닿았는지 읽기만 해서 판단한다.
 * - `drift` (비중 이탈): 포트폴리오 이격 기준(앱 비중 카드·식물 시듦과 같음)을 벗어난 날 바로. 계속 벗어나 있으면
 *   한 번만 또는 매일·3일마다·7일마다 (`driftRepeat`). 포트폴리오마다 끌 수 있다.
 * - `rebalancing` (리밸런싱 할 일 남음): 시작한 지 3일이 지나도 끝나지 않고 할 일이 남은 리밸런싱, 세션마다 한 번.
 *
 * **알림과 푸시는 다르다**: 알림은 계정의 알림함에 남는 기록이고, 푸시는 그중 일부를 기기로 보내는 전달 수단이다.
 *
 * - 자산 알림(위 세 종류)은 클라우드에 저장(cloud 모드)하는 사용자만 받는다 — 서버가 모든 cloud 사용자를 판단해
 *   알림함에 남기고(`push_notification_log`), 받을 수 있는 기기가 있으면 푸시로도 보낸다. 종류별 켜기는 알림함·푸시
 *   모두에 적용한다. 사용자당 하루 최대 1건 (여러 개면 묶는다), 밤(21~08시 KST)에는 판단하지 않는다. 문구는 계산
 *   결과만 말한다 (사고팔라고 권하지 않는다).
 * - 공지(`notice`)는 운영자가 내는 알림이다 (`notice` 표, 운영 명령 `notice:publish`). 저장 방식과 상관없이 가입한
 *   뒤 낸 공지가 모든 사용자의 알림함에 보이고, 푸시로도 내면 공지를 등록한 기기에 간다 — cloud 모드 기기만 등록한다
 *   (local 모드는 알림함에만 쌓는다). 끌 수 없다 (알림 권한으로만).
 *
 * 설정은 계정에 하나 (`notification_setting`), 기기는 받을 수 있는 종류만 등록한다 (`push_device.kinds`).
 */

import { m } from "@seedbook/domain/copy.generated";
import { UUID_PATTERN } from "./fields";

export const NOTIFICATION_KINDS = ["goal", "drift", "rebalancing"] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

/**
 * 서버가 판단해 푸시로 보내는 종류 — 기기가 등록할 수 있는 값. 기기마다 받을 수 있는 종류를 등록하고 서버는 그
 * 종류만 보낸다: 기기 로컬 예약을 하던 옛 앱(`goal` 만 등록)은 비중·리밸런싱 푸시를 받지 않아 겹치지 않는다.
 */
export const SERVER_NOTIFICATION_KINDS = [
  "goal",
  "drift",
  "rebalancing",
] as const satisfies readonly NotificationKind[];
export type ServerNotificationKind = (typeof SERVER_NOTIFICATION_KINDS)[number];

export function isServerNotificationKind(value: unknown): value is ServerNotificationKind {
  return (SERVER_NOTIFICATION_KINDS as readonly unknown[]).includes(value);
}

/** 공지 — 운영자가 내는 알림. 저장 방식과 상관없이 모든 사용자가 받는다. */
export const NOTICE_KIND = "notice";

/**
 * 기기가 푸시로 받겠다고 등록할 수 있는 종류 (`push_device.kinds`) — 자산 알림과 공지. 등록하는 기기는 cloud 모드뿐
 * 이다 (local 모드는 등록하지 않는다). 공지만 등록한 기기(자산 알림을 모두 끈 기기)는 자산 알림 푸시를 받지 않는다.
 */
export const PUSH_DEVICE_KINDS = [...SERVER_NOTIFICATION_KINDS, NOTICE_KIND] as const;
export type PushDeviceKind = (typeof PUSH_DEVICE_KINDS)[number];

export function isPushDeviceKind(value: unknown): value is PushDeviceKind {
  return (PUSH_DEVICE_KINDS as readonly unknown[]).includes(value);
}

/** cloud 모드 기기가 등록할 종류 — 공지는 늘, 자산 알림은 켠 것이 하나라도 있을 때. */
export function pushDeviceKinds(options: { assetAlerts: boolean }): PushDeviceKind[] {
  return options.assetAlerts ? [...PUSH_DEVICE_KINDS] : [NOTICE_KIND];
}

/** 조용한 시간 (KST). 이 시각부터 */
export const QUIET_START_HOUR = 21;
/** 이 시각 전까지 보내지 않는다. */
export const QUIET_END_HOUR = 8;

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** KST 시 (0~23). */
export function kstHour(date: Date): number {
  return new Date(date.getTime() + KST_OFFSET_MS).getUTCHours();
}

/** 조용한 시간(21~08시 KST)인지. */
export function isQuietHour(date: Date): boolean {
  const hour = kstHour(date);
  return hour >= QUIET_START_HOUR || hour < QUIET_END_HOUR;
}

/** KST 날짜 `YYYY-MM-DD` 두 개 사이의 달력일 (`to` − `from`). 읽을 수 없으면 0. */
export function kstDaysBetween(from: string, to: string): number {
  const diff = Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`);
  return Number.isNaN(diff) ? 0 : Math.round(diff / DAY_MS);
}

// ─── 알림 설정 (계정) ────────────────────────────────────────────────────────

/**
 * 계속 벗어나 있으면 다시 보낼지 — 한 번만 / 매일 / 3일마다 / 7일마다. 첫 알림은 벗어난 날 바로 보낸다.
 * 서버 열은 text 라 값을 더해도 마이그레이션이 없다 (옛 앱은 모르는 값을 기본값으로 읽는다).
 */
export const DRIFT_REPEATS = ["once", "daily", "every3days", "weekly"] as const;
export type DriftRepeat = (typeof DRIFT_REPEATS)[number];
/** 반복 간격 (일). `once` 는 다시 보내지 않는다. */
export const DRIFT_REPEAT_INTERVAL: Record<Exclude<DriftRepeat, "once">, number> = {
  daily: 1,
  every3days: 3,
  weekly: 7,
};

/** 반복 선택지 이름 — "반복 안 함" · "매일" · "3일마다" · "7일마다" (설정 화면 "알림 반복"). */
export function driftRepeatLabel(repeat: DriftRepeat): string {
  if (repeat === "once") return m.notify_repeat_once();
  const days = DRIFT_REPEAT_INTERVAL[repeat];
  return days === 1 ? m.notify_repeat_daily() : m.notify_repeat_every_days({ days });
}
/** 리밸런싱을 시작하고 할 일이 남은 채 며칠이 지나면 알릴지. */
export const REBALANCING_REMINDER_DAYS = 3;
/** 알림을 끈 포트폴리오를 몇 개까지 기억하는지. */
export const MAX_MUTED_PORTFOLIOS = 200;

export interface NotificationSettings {
  goal: boolean;
  drift: boolean;
  driftRepeat: DriftRepeat;
  rebalancing: boolean;
  /** 비중 이탈 알림을 끈 포트폴리오 id. */
  mutedPortfolioIds: string[];
}

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  goal: true,
  drift: true,
  driftRepeat: "once",
  rebalancing: true,
  mutedPortfolioIds: [],
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isPortfolioId = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.length <= 100;

/**
 * 저장된 값을 설정으로 읽는다. 없거나 깨진 필드는 기본값, 모르는 필드(옛 설정 `driftDays`·`driftBig`·`reminderHour`
 * 등)는 버린다.
 */
export function readNotificationSettings(value: unknown): NotificationSettings {
  const raw = isRecord(value) ? value : {};
  const flag = (key: "goal" | "drift" | "rebalancing") =>
    typeof raw[key] === "boolean" ? (raw[key] as boolean) : DEFAULT_NOTIFICATION_SETTINGS[key];
  // 서버 포트폴리오 id 는 uuid 다 — 다른 값(기기 안에서만 쓰던 옛 id)은 끌 대상이 없어 버린다 (서버 칸이 uuid[]).
  const muted = Array.isArray(raw.mutedPortfolioIds)
    ? [
        ...new Set(
          raw.mutedPortfolioIds.filter(
            (id): id is string => isPortfolioId(id) && UUID_PATTERN.test(id)
          )
        ),
      ].slice(0, MAX_MUTED_PORTFOLIOS)
    : DEFAULT_NOTIFICATION_SETTINGS.mutedPortfolioIds;
  return {
    goal: flag("goal"),
    drift: flag("drift"),
    driftRepeat: (DRIFT_REPEATS as readonly unknown[]).includes(raw.driftRepeat)
      ? (raw.driftRepeat as DriftRepeat)
      : DEFAULT_NOTIFICATION_SETTINGS.driftRepeat,
    rebalancing: flag("rebalancing"),
    mutedPortfolioIds: muted,
  };
}

/** 요청 본문을 설정으로 읽는다 (`PUT /api/me/notification-settings`). 모든 필드가 맞아야 한다. 아니면 null. */
export function parseNotificationSettings(value: unknown): NotificationSettings | null {
  if (!isRecord(value)) return null;
  const read = readNotificationSettings(value);
  const ids = value.mutedPortfolioIds;
  const valid =
    value.goal === read.goal &&
    value.drift === read.drift &&
    value.driftRepeat === read.driftRepeat &&
    value.rebalancing === read.rebalancing &&
    Array.isArray(ids) &&
    ids.length <= MAX_MUTED_PORTFOLIOS &&
    ids.every(isPortfolioId);
  return valid ? read : null;
}

/** 켠 알림이 하나라도 있는지 — 없으면 기기 등록을 지운다. */
export function anyNotificationEnabled(settings: NotificationSettings): boolean {
  return settings.goal || settings.drift || settings.rebalancing;
}

/** 이 포트폴리오의 비중 이탈 알림을 받는지. */
export function driftNotificationsOn(settings: NotificationSettings, portfolioId: string): boolean {
  return settings.drift && !settings.mutedPortfolioIds.includes(portfolioId);
}

// ─── 비중 이탈 (서버) ────────────────────────────────────────────────────────

/**
 * 이번 이탈에서 지금 알릴 차례(벗어난 지 며칠째)인지. 이탈한 지 `elapsedDays` 일이 지났고 지난번에 `notifiedDays`
 * 일째로 알렸다(없으면 null). 첫 알림은 벗어난 날(0일째), 반복하면 간격(`DRIFT_REPEAT_INTERVAL`)마다. 그날이
 * 주말이었으면 다음 판단 날 보낸다 — 차례는 지난 가장 최근 것. 알릴 차례가 아니면 null.
 */
export function dueDriftDays(
  settings: Pick<NotificationSettings, "driftRepeat">,
  elapsedDays: number,
  notifiedDays: number | null
): number | null {
  if (elapsedDays < 0) return null;
  if (settings.driftRepeat === "once") return notifiedDays === null ? 0 : null;
  const interval = DRIFT_REPEAT_INTERVAL[settings.driftRepeat];
  const due = Math.floor(elapsedDays / interval) * interval;
  return notifiedDays === null || due > notifiedDays ? due : null;
}

/** 서버가 기록하는 포트폴리오 하나의 이탈 상태 (`drift_notification_state`). 날짜는 KST `YYYY-MM-DD`. */
export interface DriftTrackState {
  /** 이번 이탈을 시작한 날. 기준 안이면 null. */
  driftSince: string | null;
  /** 마지막으로 기준 안이라고 판정한 날. */
  lastOkOn: string | null;
  /** 이번 이탈에서 마지막으로 알린 차례 — 벗어난 지 며칠째 (`dueDriftDays`). */
  notifiedDays: number | null;
}

/**
 * 그날(`date`) 판정으로 이탈 상태를 넘긴다 (시세가 다 온 평가에서만 부른다). 그대로면 같은 참조.
 *
 * - 벗어났는데 진행 중인 이탈이 없으면 그날 시작한 새 이탈. 앱의 식물 시듦(기기 상태, 기기마다 다를 수 있다)은
 *   보지 않는다 — 알림의 "며칠째" 는 서버가 본 날로 센다.
 * - 기준 안이면 바로 이탈을 끝낸다 (앱 `trackDriftSince` 와 같음). 다시 벗어나면 새 이탈이다.
 */
export function trackDrift(
  previous: DriftTrackState | null,
  drifting: boolean,
  date: string
): DriftTrackState {
  if (!drifting) {
    if (previous && previous.driftSince === null && previous.lastOkOn === date) return previous;
    return { driftSince: null, lastOkOn: date, notifiedDays: null };
  }
  if (previous?.driftSince) return previous;
  return { driftSince: date, lastOkOn: previous?.lastOkOn ?? null, notifiedDays: null };
}

/** 비중 이탈 알림의 중복 방지 키 — 이탈(시작일)·차례마다 한 번. */
export function driftNotificationKey(portfolioId: string, driftSince: string, days: number) {
  return `drift:${portfolioId}:${driftSince}:${days}`;
}

/** 리밸런싱 할 일 알림의 중복 방지 키 — 세션마다 한 번. */
export function rebalancingNotificationKey(rebalancingId: string) {
  return `rebalancing:${rebalancingId}`;
}

// ─── 목표 도달 (서버) ────────────────────────────────────────────────────────

/** 마지막 성장 단계 (꽃). 이 단계의 목표를 이루면 열매가 열린다. */
const LAST_PLANT_STAGE = 4;

/** 목표 도달 알림의 중복 방지 키 — 목표(`goal` id)·단계(이룬 단계 수)마다 한 번. */
export function goalNotificationKey(goalId: string, stage: number) {
  return `goal:${goalId}:${stage}`;
}

/** 원 → "1,200만원" (만원 미만 절삭, 앱 `numberToKorean` 과 같은 모양). */
export function wonLabel(won: number): string {
  const manwon = Math.floor(Math.abs(won) / 10000);
  if (manwon === 0) return "0원";
  const group = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const jo = Math.floor(manwon / 1_0000_0000);
  const eok = Math.floor((manwon % 1_0000_0000) / 1_0000);
  const man = manwon % 1_0000;
  const parts = [
    jo > 0 ? `${group(jo)}조` : "",
    eok > 0 ? `${group(eok)}억` : "",
    man > 0 ? `${group(man)}만` : "",
  ];
  return `${won < 0 ? "-" : ""}${parts.join("")}원`;
}

/** 알림에 쓰는 이름 — 포트폴리오 이름 (식물 이름은 없앴다). */
export function plantNotificationLabel(portfolioName: string): string {
  return portfolioName.trim() || m.push_unnamed_portfolio();
}

export interface NotificationMessage {
  title: string;
  body: string;
}

export interface ReachedGoal {
  label: string;
  goalAmount: number;
  growthStage: number;
}

/** 목표 도달 알림 문구. 여러 식물이면 한 건으로 묶는다. */
export function goalReachedMessage(reached: readonly ReachedGoal[]): NotificationMessage | null {
  const [first] = reached;
  if (!first) return null;
  if (reached.length > 1) {
    return {
      title: m.push_goal_many_title({ count: reached.length }),
      body: m.push_goal_many_body({ labels: reached.map((r) => r.label).join(", ") }),
    };
  }
  const amount = wonLabel(first.goalAmount);
  return {
    title: first.label,
    body:
      first.growthStage >= LAST_PLANT_STAGE
        ? m.push_goal_last_body({ amount })
        : m.push_goal_body({ amount }),
  };
}

// ─── 비중 이탈·리밸런싱 문구, 묶음 ───────────────────────────────────────────

export interface DriftNotice {
  label: string;
  /** 벗어난 지 며칠째 (0 = 첫날). */
  days: number;
  /** 가장 많이 벗어난 종목 이름. 예수금이면 null. */
  worstName: string | null;
  /** 그 행의 이격률 (%, `driftMode` 기준, 부호 있음). */
  worstDriftPercent: number;
  /** 그 행의 지금 비중 (%). */
  worstActualPercent: number;
  driftMode: "relative" | "absolute";
  thresholdPercent: number;
}

export interface RebalancingNotice {
  label: string;
  /** 시작한 지 며칠 (달력일). */
  days: number;
  /** 남은 할 일 수. */
  remaining: number;
}

/** 한 사용자에게 오늘 알릴 것 하나. */
export type NotificationItem =
  | { kind: "goal"; portfolioId: string; goal: ReachedGoal }
  | { kind: "drift"; portfolioId: string; drift: DriftNotice }
  | { kind: "rebalancing"; rebalancingId: string; rebalancing: RebalancingNotice };

/** 푸시에 싣는 값 — 눌렀을 때 열 화면을 정한다. 여러 개를 묶었으면 `summary` (홈), 공지는 `notice` (알림함). */
export interface NotificationData {
  kind: NotificationKind | "summary" | typeof NOTICE_KIND;
  portfolioId?: string;
  rebalancingId?: string;
  noticeId?: string;
}

export type NotificationPush = NotificationMessage & { data: NotificationData };

/** 소수 첫째 자리, 끝의 .0 은 뺀다 (17 / 10.2). */
const percentNumber = (value: number) => String(Number(value.toFixed(1)));

/** 가장 많이 벗어난 행을 말로 — "삼성전자 목표보다 6.2%p 많아요 (기준 ±5%p)". */
function worstDriftLabel(drift: DriftNotice): string {
  const threshold = percentNumber(drift.thresholdPercent);
  if (drift.worstName === null) {
    return m.push_drift_worst_cash({ actual: percentNumber(drift.worstActualPercent) });
  }
  return m.push_drift_worst_stock({
    name: drift.worstName,
    amount: percentNumber(Math.abs(drift.worstDriftPercent)),
    unit: drift.driftMode === "relative" ? "%" : "%p",
    direction: drift.worstDriftPercent < 0 ? "under" : "over",
    threshold,
  });
}

function driftMessage(drift: DriftNotice): NotificationMessage {
  return {
    title: drift.label,
    body: m.push_drift_body({
      days: drift.days,
      worst: drift.worstName === null ? "cash" : "stock",
      detail: worstDriftLabel(drift),
    }),
  };
}

function rebalancingMessage(notice: RebalancingNotice): NotificationMessage {
  return {
    title: notice.label,
    body: m.push_rebalancing_body({ days: notice.days, remaining: notice.remaining }),
  };
}

/** 묶을 때의 짧은 문구. */
function shortLabel(item: NotificationItem): string {
  switch (item.kind) {
    case "goal":
      return m.push_summary_goal({ label: item.goal.label });
    case "drift":
      return m.push_summary_drift({ label: item.drift.label, days: item.drift.days });
    case "rebalancing":
      return m.push_summary_rebalancing({
        label: item.rebalancing.label,
        remaining: item.rebalancing.remaining,
      });
  }
}

/** 묶는 순서: 목표 도달 → 비중 이탈 → 리밸런싱. */
function itemOrder(item: NotificationItem): number {
  if (item.kind === "goal") return 0;
  if (item.kind === "drift") return 1;
  return 2;
}

/** 오늘 알릴 것을 한 건으로 (하루 1건). 없으면 null. */
export function notificationMessage(items: readonly NotificationItem[]): NotificationPush | null {
  const sorted = [...items].sort((a, b) => itemOrder(a) - itemOrder(b));
  const [first] = sorted;
  if (!first) return null;

  const goals = sorted.flatMap((item) => (item.kind === "goal" ? [item.goal] : []));
  if (goals.length === sorted.length) {
    const message = goalReachedMessage(goals);
    if (!message) return null;
    const single = first.kind === "goal" && goals.length === 1;
    return {
      ...message,
      data: single ? { kind: "goal", portfolioId: first.portfolioId } : { kind: "goal" },
    };
  }
  if (sorted.length > 1) {
    return {
      title: m.push_summary_title({ count: sorted.length }),
      body: sorted.map(shortLabel).join(" · "),
      data: { kind: "summary" },
    };
  }
  if (first.kind === "drift") {
    return {
      ...driftMessage(first.drift),
      data: { kind: "drift", portfolioId: first.portfolioId },
    };
  }
  if (first.kind === "rebalancing") {
    return {
      ...rebalancingMessage(first.rebalancing),
      data: { kind: "rebalancing", rebalancingId: first.rebalancingId },
    };
  }
  return null;
}

// ─── 알림함 ──────────────────────────────────────────────────────────────────

/** 알림함에 보여 주는 최근 알림 수. */
export const INBOX_LIMIT = 50;

/** 알림함에 보이는 종류 — 자산 알림과 공지. */
export const INBOX_KINDS = [...NOTIFICATION_KINDS, NOTICE_KIND] as const;
export type InboxKind = (typeof INBOX_KINDS)[number];

/** 알림함에서 공지의 키 (`notice:<id>`) — 자산 알림 키(`goal:`·`drift:`·`rebalancing:`)와 겹치지 않는다. */
export function noticeInboxKey(noticeId: string): string {
  return `${NOTICE_KIND}:${noticeId}`;
}

/** 공지 키면 공지 id, 아니면 null. */
export function noticeIdOfInboxKey(key: string): string | null {
  const prefix = `${NOTICE_KIND}:`;
  return key.startsWith(prefix) && key.length > prefix.length ? key.slice(prefix.length) : null;
}

/** 공지에 다는 링크 — https 주소만 (눌렀을 때 브라우저로 연다). 아니면 null. */
export function noticeUrl(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 2000) return null;
  try {
    return new URL(value).protocol === "https:" ? value : null;
  } catch {
    return null;
  }
}

/**
 * 알림함을 받을 때 공지도 달라는 쿼리 (`GET /api/me/notifications?include=notice`). 공지를 모르는 옛 앱은 이
 * 쿼리 없이 불러 자산 알림만 받는다 — 옛 앱은 모르는 종류를 버리는데 읽지 않은 수에는 세면 벨만 켜진다.
 */
export const INBOX_INCLUDE_NOTICES_QUERY = "include=notice";

/** 알림함의 알림 하나 (`GET /api/me/notifications`). 자산 알림 기록(`push_notification_log`)과 공지(`notice`). */
export interface InboxNotification {
  /** 알림함 키 — 읽음 표시에 쓴다. 자산 알림은 중복 방지 키, 공지는 `notice:<id>`. */
  key: string;
  kind: InboxKind;
  title: string;
  body: string;
  portfolioId: string | null;
  rebalancingId: string | null;
  /** 공지에 단 https 링크 (없으면 null). */
  url: string | null;
  /** 남긴(공지는 낸) 시각 (ISO). */
  createdAt: string;
  read: boolean;
}

export interface NotificationInbox {
  items: InboxNotification[];
  /** 읽지 않은 알림 수 (목록 밖 것 포함). */
  unread: number;
  /** 이 쪽 뒤에 더 오래된 알림이 있는지 — 마지막 알림의 `inboxCursor` 로 다음 쪽을 받는다 (옛 서버는 없음 → false). */
  hasMore: boolean;
}

/**
 * 알림함의 다음 쪽을 달라는 쿼리 이름 (`GET /api/me/notifications?before=<커서>`). 커서는 그 쪽 마지막 알림의
 * `inboxCursor` 다. 없으면 맨 앞 쪽.
 */
export const INBOX_BEFORE_PARAM = "before";

/** 알림함 순서 — 최신순, 같은 시각이면 키의 내림차순(코드 단위, 서버 SQL 은 `COLLATE "C"`). 쪽이 겹치지 않는다. */
export function compareInboxNewestFirst(
  a: Pick<InboxNotification, "createdAt" | "key">,
  b: Pick<InboxNotification, "createdAt" | "key">
): number {
  if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? 1 : -1;
  if (a.key === b.key) return 0;
  return a.key < b.key ? 1 : -1;
}

const CURSOR_SEPARATOR = "_";
const MAX_KEY_LENGTH = 200;

/** 이 알림 다음(더 오래된 것)부터 받는 커서 — `<ISO 시각>_<키>` (ISO 시각에는 `_` 가 없다). */
export function inboxCursor(item: Pick<InboxNotification, "createdAt" | "key">): string {
  return `${item.createdAt}${CURSOR_SEPARATOR}${item.key}`;
}

/** 커서를 읽는다. 시각이 ISO(밀리초)가 아니거나 키가 비었거나 길면 null. */
export function parseInboxCursor(value: string): { createdAt: string; key: string } | null {
  const at = value.indexOf(CURSOR_SEPARATOR);
  if (at < 0) return null;
  const createdAt = value.slice(0, at);
  const key = value.slice(at + 1);
  if (key.length === 0 || key.length > MAX_KEY_LENGTH) return null;
  const time = Date.parse(createdAt);
  if (Number.isNaN(time) || new Date(time).toISOString() !== createdAt) return null;
  return { createdAt, key };
}

/**
 * 읽음·지우기 요청 본문 (`POST /api/me/notifications/read`·`/hide`) — `{ keys: string[] }` (그 알림들, 한 번에
 * `INBOX_LIMIT` 개까지) 또는 `{ all: true }` (전부). 아니면 null.
 */
export function parseInboxKeys(body: unknown): string[] | "all" | null {
  if (!isRecord(body)) return null;
  if (body.all === true) return "all";
  const { keys } = body;
  if (!Array.isArray(keys) || keys.length > INBOX_LIMIT) return null;
  const valid = keys.every(
    (key) => typeof key === "string" && key.length > 0 && key.length <= MAX_KEY_LENGTH
  );
  return valid ? (keys as string[]) : null;
}

const isInboxKind = (value: unknown): value is InboxKind =>
  (INBOX_KINDS as readonly unknown[]).includes(value);

const textOrNull = (value: unknown) => (typeof value === "string" ? value : null);

/** 응답 본문을 알림함으로 읽는다. 깨진 항목·모르는 종류는 버린다. */
export function readNotificationInbox(value: unknown): NotificationInbox {
  const raw = isRecord(value) ? value : {};
  const items = (Array.isArray(raw.items) ? raw.items : []).flatMap(
    (entry): InboxNotification[] => {
      if (!isRecord(entry)) return [];
      const { key, kind, title, body, createdAt } = entry;
      if (typeof key !== "string" || !isInboxKind(kind)) return [];
      if (typeof title !== "string" || typeof body !== "string" || typeof createdAt !== "string") {
        return [];
      }
      return [
        {
          key,
          kind,
          title,
          body,
          portfolioId: textOrNull(entry.portfolioId),
          rebalancingId: textOrNull(entry.rebalancingId),
          url: noticeUrl(entry.url),
          createdAt,
          read: entry.read === true,
        },
      ];
    }
  );
  const unread = typeof raw.unread === "number" && raw.unread >= 0 ? Math.floor(raw.unread) : 0;
  return { items, unread, hasMore: raw.hasMore === true };
}
