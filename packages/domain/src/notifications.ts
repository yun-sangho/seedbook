/**
 * 알림 규칙 (서버·앱 공용). 세 종류 모두 서버가 평일 장 마감 뒤 그날 종가로 판단해 푸시로 보낸다 (stock-crawler
 * 오후 job, `packages/database/src/push/`). 앱이 꺼져 있어도 오고, 기기 로컬 예약은 없다.
 *
 * - `goal` (목표 도달): 앱과 같은 성장 조건(`plant-goal-check.ts`)으로 다음 목표에 닿았는지 읽기만 해서 판단한다.
 * - `drift` (비중 이탈): 포트폴리오 이격 기준(앱 비중 카드·식물 시듦과 같음)을 벗어난 지 `driftDays` 일째 (달력일).
 *   한 번만 또는 7일마다. "크게 벗어나면 바로" 를 켜면 기준의 2배를 넘은 날 바로 (같은 이탈 동안 한 번).
 * - `rebalancing` (리밸런싱 할 일 남음): 시작한 지 3일이 지나도 끝나지 않고 할 일이 남은 리밸런싱, 세션마다 한 번.
 *
 * 사용자당 하루 최대 1건 (여러 개면 묶는다), 밤(21~08시 KST)에는 보내지 않는다. 문구는 계산 결과만 말한다
 * (사고팔라고 권하지 않는다). 알림은 클라우드에 저장(cloud 모드)할 때만 받는다. 설정은 계정에 하나
 * (`notification_setting`), 기기는 받을 수 있는 종류만 등록한다 (`push_device.kinds`).
 *
 * database 패키지가 이 파일을 import 하므로 다른 모듈을 import 하지 않는다 (`database-imports.test.ts`).
 */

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

/** 비중이 기준을 벗어난 지 며칠째에 알릴지 (0 = 바로, 벗어난 첫날). 7일째부터 식물이 시들기 시작한다. */
export const DRIFT_REMINDER_DAYS: readonly number[] = [0, 3, 7, 14];
/** 계속 벗어나 있으면 다시 보낼지 — 한 번만 / 7일마다. */
export const DRIFT_REPEATS = ["once", "weekly"] as const;
export type DriftRepeat = (typeof DRIFT_REPEATS)[number];
/** `weekly` 의 간격 (일). */
export const DRIFT_REPEAT_DAYS = 7;
/** "크게 벗어나면 바로" — 포트폴리오 기준의 몇 배를 넘으면. */
export const BIG_DRIFT_FACTOR = 2;
/** 리밸런싱을 시작하고 할 일이 남은 채 며칠이 지나면 알릴지. */
export const REBALANCING_REMINDER_DAYS = 3;
/** 알림을 끈 포트폴리오를 몇 개까지 기억하는지. */
export const MAX_MUTED_PORTFOLIOS = 200;

export interface NotificationSettings {
  goal: boolean;
  drift: boolean;
  /** 비중 이탈 며칠째에 알릴지 (`DRIFT_REMINDER_DAYS`). */
  driftDays: number;
  driftRepeat: DriftRepeat;
  /** 기준의 `BIG_DRIFT_FACTOR` 배를 넘으면 기간과 상관없이 그날 알린다. */
  driftBig: boolean;
  rebalancing: boolean;
  /** 비중 이탈 알림을 끈 포트폴리오 id. */
  mutedPortfolioIds: string[];
}

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  goal: true,
  drift: true,
  driftDays: 7,
  driftRepeat: "once",
  driftBig: false,
  rebalancing: true,
  mutedPortfolioIds: [],
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isPortfolioId = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.length <= 100;

/** 저장된 값을 설정으로 읽는다. 없거나 깨진 필드는 기본값 (예전 기기 설정의 `reminderHour` 등은 버린다). */
export function readNotificationSettings(value: unknown): NotificationSettings {
  const raw = isRecord(value) ? value : {};
  const flag = (key: "goal" | "drift" | "driftBig" | "rebalancing") =>
    typeof raw[key] === "boolean" ? (raw[key] as boolean) : DEFAULT_NOTIFICATION_SETTINGS[key];
  const muted = Array.isArray(raw.mutedPortfolioIds)
    ? [...new Set(raw.mutedPortfolioIds.filter(isPortfolioId))].slice(0, MAX_MUTED_PORTFOLIOS)
    : DEFAULT_NOTIFICATION_SETTINGS.mutedPortfolioIds;
  return {
    goal: flag("goal"),
    drift: flag("drift"),
    driftDays: DRIFT_REMINDER_DAYS.includes(raw.driftDays as number)
      ? (raw.driftDays as number)
      : DEFAULT_NOTIFICATION_SETTINGS.driftDays,
    driftRepeat: (DRIFT_REPEATS as readonly unknown[]).includes(raw.driftRepeat)
      ? (raw.driftRepeat as DriftRepeat)
      : DEFAULT_NOTIFICATION_SETTINGS.driftRepeat,
    driftBig: flag("driftBig"),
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
    value.driftDays === read.driftDays &&
    value.driftRepeat === read.driftRepeat &&
    value.driftBig === read.driftBig &&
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
 * 이번 이탈에서 지금 알릴 차례(벗어난 지 며칠째)인지. 이탈한 지 `elapsedDays` 일이 지났고 지난번에
 * `notifiedDays` 일째로 알렸다(없으면 null). 그날이 주말이었으면 다음 판단 날 실제 일수로 보낸다 — 차례는
 * 지난 가장 최근 것 (`driftDays`, 7일마다면 + 7·14…). 알릴 차례가 아니면 null.
 */
export function dueDriftDays(
  settings: Pick<NotificationSettings, "driftDays" | "driftRepeat">,
  elapsedDays: number,
  notifiedDays: number | null
): number | null {
  if (elapsedDays < settings.driftDays) return null;
  if (settings.driftRepeat === "once") return notifiedDays === null ? settings.driftDays : null;
  const steps = Math.floor((elapsedDays - settings.driftDays) / DRIFT_REPEAT_DAYS);
  const due = settings.driftDays + steps * DRIFT_REPEAT_DAYS;
  return notifiedDays === null || due > notifiedDays ? due : null;
}

/** 서버가 기록하는 포트폴리오 하나의 이탈 상태 (`drift_notification_state`). 날짜는 KST `YYYY-MM-DD`. */
export interface DriftTrackState {
  /** 이번 이탈을 시작한 날. 기준 안이면 null. */
  driftSince: string | null;
  /** 마지막으로 기준 안이라고 판정한 날. */
  lastOkOn: string | null;
  /** 이번 이탈에서 마지막으로 알린 "며칠째". */
  notifiedDays: number | null;
  /** 이번 이탈에서 "크게 벗어남" 을 알렸는지. */
  bigNotified: boolean;
}

/**
 * 그날(`date`) 판정으로 이탈 상태를 넘긴다 (시세가 다 온 평가에서만 부른다). 그대로면 같은 참조.
 *
 * - 벗어났는데 진행 중인 이탈이 없으면 새 이탈. 시작일은 오늘, 다만 앱이 먼저 본 이탈(`appDriftSince`, 식물의
 *   `driftSince` 의 KST 날짜)이 서버가 마지막으로 기준 안이라고 본 날보다 뒤면 그날 — 식물이 시든 정도와
 *   "며칠째" 가 어긋나지 않게.
 * - 기준 안이면 바로 이탈을 끝낸다 (앱 `trackDriftSince` 와 같음). 다시 벗어나면 새 이탈이다.
 */
export function trackDrift(
  previous: DriftTrackState | null,
  drifting: boolean,
  appDriftSince: string | null,
  date: string
): DriftTrackState {
  if (!drifting) {
    if (previous && previous.driftSince === null && previous.lastOkOn === date) return previous;
    return { driftSince: null, lastOkOn: date, notifiedDays: null, bigNotified: false };
  }
  if (previous?.driftSince) return previous;
  const lastOk = previous?.lastOkOn ?? null;
  const fromApp =
    appDriftSince !== null && appDriftSince <= date && (lastOk === null || appDriftSince > lastOk);
  return {
    driftSince: fromApp ? appDriftSince : date,
    lastOkOn: lastOk,
    notifiedDays: null,
    bigNotified: false,
  };
}

/** 크게 벗어났는지 — |이격률| 이 기준의 `BIG_DRIFT_FACTOR` 배를 넘는다. */
export function isBigDrift(driftPercent: number, thresholdPercent: number): boolean {
  return Math.abs(driftPercent) > thresholdPercent * BIG_DRIFT_FACTOR;
}

/** 비중 이탈 알림의 중복 방지 키 — 이탈(시작일)·차례마다 한 번. */
export function driftNotificationKey(portfolioId: string, driftSince: string, days: number) {
  return `drift:${portfolioId}:${driftSince}:${days}`;
}

/** "크게 벗어남" 알림의 중복 방지 키 — 이탈마다 한 번. */
export function bigDriftNotificationKey(portfolioId: string, driftSince: string) {
  return `drift-big:${portfolioId}:${driftSince}`;
}

/** 리밸런싱 할 일 알림의 중복 방지 키 — 세션마다 한 번. */
export function rebalancingNotificationKey(rebalancingId: string) {
  return `rebalancing:${rebalancingId}`;
}

// ─── 목표 도달 (서버) ────────────────────────────────────────────────────────

/** 마지막 성장 단계 (꽃). 이 단계의 목표를 이루면 열매가 열린다. */
const LAST_PLANT_STAGE = 4;

/** 목표 도달 알림의 중복 방지 키 — 수확 주기·단계마다 한 번. */
export function goalNotificationKey(portfolioId: string, season: number, growthStage: number) {
  return `goal:${portfolioId}:${season}:${growthStage}`;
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

/** 알림에 쓰는 식물 이름 — 식물 이름, 없으면 포트폴리오 이름. */
export function plantNotificationLabel(plantName: string, portfolioName: string): string {
  return plantName.trim() || portfolioName.trim() || "이름 없는 포트폴리오";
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
      title: `목표에 닿은 식물이 ${reached.length}개 있어요`,
      body: `${reached.map((r) => r.label).join(", ")} · 정원에서 확인해 보세요.`,
    };
  }
  const goal = first.growthStage >= LAST_PLANT_STAGE ? "마지막 목표" : "목표";
  return {
    title: first.label,
    body: `평가금액이 ${goal} ${wonLabel(first.goalAmount)}에 닿았어요. 정원에서 확인해 보세요.`,
  };
}

// ─── 비중 이탈·리밸런싱 문구, 묶음 ───────────────────────────────────────────

export interface DriftNotice {
  label: string;
  /** 벗어난 지 며칠째 (0 = 첫날). */
  days: number;
  /** 기준의 2배를 넘어 바로 알리는 것. */
  big: boolean;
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

/** 푸시에 싣는 값 — 눌렀을 때 열 화면을 정한다. 여러 개를 묶었으면 `summary` (홈). */
export interface NotificationData {
  kind: NotificationKind | "summary";
  portfolioId?: string;
  rebalancingId?: string;
}

export type NotificationPush = NotificationMessage & { data: NotificationData };

/** 소수 첫째 자리, 끝의 .0 은 뺀다 (17 / 10.2). */
const percentNumber = (value: number) => String(Number(value.toFixed(1)));
/** 부호 있는 소수 첫째 자리 ("+6.2" / "-3.0"). */
const signedPercent = (value: number) => {
  const rounded = Number(value.toFixed(1));
  return `${rounded > 0 ? "+" : ""}${rounded.toFixed(1)}`;
};

/** 가장 많이 벗어난 행을 숫자로 — "삼성전자 +6.2%p (기준 ±5%p)". */
function worstDriftLabel(drift: DriftNotice): string {
  const threshold = percentNumber(drift.thresholdPercent);
  if (drift.worstName === null) {
    return `예수금 비중 ${percentNumber(drift.worstActualPercent)}% (목표 0%)`;
  }
  return drift.driftMode === "relative"
    ? `${drift.worstName} 목표 대비 ${signedPercent(drift.worstDriftPercent)}% (기준 ±${threshold}%)`
    : `${drift.worstName} ${signedPercent(drift.worstDriftPercent)}%p (기준 ±${threshold}%p)`;
}

function driftLead(drift: DriftNotice): string {
  if (drift.big) return `비중이 기준의 ${BIG_DRIFT_FACTOR}배 넘게 벗어났어요.`;
  if (drift.days === 0) return "비중이 기준을 벗어났어요.";
  return `비중이 기준을 벗어난 지 ${drift.days}일째예요.`;
}

function driftMessage(drift: DriftNotice): NotificationMessage {
  const what = drift.worstName === null ? "가장 많이 벗어난 것" : "가장 많이 벗어난 종목";
  return { title: drift.label, body: `${driftLead(drift)} ${what}: ${worstDriftLabel(drift)}` };
}

function rebalancingMessage(notice: RebalancingNotice): NotificationMessage {
  return {
    title: notice.label,
    body: `리밸런싱을 시작한 지 ${notice.days}일이 지났고 할 일이 ${notice.remaining}개 남았어요.`,
  };
}

/** 묶을 때의 짧은 문구. */
function shortLabel(item: NotificationItem): string {
  switch (item.kind) {
    case "goal":
      return `${item.goal.label} 목표 도달`;
    case "drift":
      if (item.drift.big) return `${item.drift.label} 비중 크게 이탈`;
      return item.drift.days === 0
        ? `${item.drift.label} 비중 이탈`
        : `${item.drift.label} 비중 이탈 ${item.drift.days}일째`;
    case "rebalancing":
      return `${item.rebalancing.label} 할 일 ${item.rebalancing.remaining}개`;
  }
}

/** 묶는 순서: 목표 도달 → 크게 벗어남 → 비중 이탈 → 리밸런싱. */
function itemOrder(item: NotificationItem): number {
  if (item.kind === "goal") return 0;
  if (item.kind === "drift") return item.drift.big ? 1 : 2;
  return 3;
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
      title: `확인할 것이 ${sorted.length}개 있어요`,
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

/** 알림함의 알림 하나 (`GET /api/me/notifications`). 보낸 푸시 기록(`push_notification_log`)에서 읽는다. */
export interface InboxNotification {
  /** 중복 방지 키 — 읽음 표시에 쓴다. */
  key: string;
  kind: NotificationKind;
  title: string;
  body: string;
  portfolioId: string | null;
  rebalancingId: string | null;
  /** 보낸 시각 (ISO). */
  createdAt: string;
  read: boolean;
}

export interface NotificationInbox {
  items: InboxNotification[];
  /** 읽지 않은 알림 수 (목록 밖 것 포함). */
  unread: number;
}

const isNotificationKind = (value: unknown): value is NotificationKind =>
  (NOTIFICATION_KINDS as readonly unknown[]).includes(value);

const textOrNull = (value: unknown) => (typeof value === "string" ? value : null);

/** 응답 본문을 알림함으로 읽는다. 깨진 항목은 버린다. */
export function readNotificationInbox(value: unknown): NotificationInbox {
  const raw = isRecord(value) ? value : {};
  const items = (Array.isArray(raw.items) ? raw.items : []).flatMap(
    (entry): InboxNotification[] => {
      if (!isRecord(entry)) return [];
      const { key, kind, title, body, createdAt } = entry;
      if (typeof key !== "string" || !isNotificationKind(kind)) return [];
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
          createdAt,
          read: entry.read === true,
        },
      ];
    }
  );
  const unread = typeof raw.unread === "number" && raw.unread >= 0 ? Math.floor(raw.unread) : 0;
  return { items, unread };
}
