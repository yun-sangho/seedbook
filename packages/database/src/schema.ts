/**
 * Drizzle schema. 모든 테이블은 seedbook 스키마에 위치한다.
 * Postgres 의 default 스키마(public)는 사용하지 않는다.
 * 칸 타입은 `packages/database/AGENTS.md` "칸 타입 규칙" 을 따른다 (시각 timestamptz(3), 금액 bigint mode number …).
 */

import type { DRIFT_MODES } from "@seedbook/domain/records/portfolio";
import type {
  REBALANCING_TASK_ACTIONS,
  STOCK_PRICE_KINDS,
} from "@seedbook/domain/records/rebalancing-task";
import { relations, sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  bigint,
  boolean,
  customType,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgSchema,
  primaryKey,
  serial,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const seedbook = pgSchema("seedbook");

/**
 * 동기화 레코드 테이블이 갖는 컬럼.
 *
 * - `deletedAt`: 삭제 톰스톤. 다른 기기가 pull 로 삭제를 알 수 있도록 행을 바로 지우지 않는다.
 */
function syncColumns() {
  return {
    deletedAt: timestamp("deletedAt", { withTimezone: true, precision: 3, mode: "date" }),
  };
}

/**
 * 동기화 v2 레코드 (`packages/domain` 의 정의) 의 공통 열 중 v2-2 에서 더한 것.
 *
 * - `changeSeq`: 사용자별 변경 번호 (`user_sync_state.seq` 로 매긴다, 설계 §4.4). pull 커서다.
 *   기본값이 없다 — 레코드 표에 쓸 때 `reserveChangeSeqs` 로 번호를 받지 않으면 insert 가 실패한다
 *   (번호가 없으면 pull 이 놓친다).
 * - `sortKey`: 목록 순서 (분수 인덱스). 정렬하는 레코드 표(포트폴리오)에만 있고, 서버가 쓰는 길은 모두 키를 넣는다.
 */
function changeSeqColumn() {
  return bigint("changeSeq", { mode: "number" }).notNull();
}

function sortKeyColumn() {
  return text("sortKey").notNull();
}

/** 번호 없이 행이 생길 수 있는 표의 `changeSeq` (기본값 0 — pull 이 건너뛴다). */
function defaultedChangeSeqColumn() {
  return bigint("changeSeq", { mode: "number" }).notNull().default(0);
}

/**
 * 하위 레코드 테이블의 공통 열 (설계 §2.2). 루트와 달리 `updatedAt` 은 DB `now()` 로 찍는다.
 * `userId` 는 v1 쓰기 경로가 채우지 않으므로 nullable 이다 (backfill 이 부모에서 채움).
 */
function childSyncColumns() {
  return {
    userId: text("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade", onUpdate: "cascade" }),
    ...syncColumns(),
    changeSeq: changeSeqColumn(),
    createdAt: timestamp("createdAt", { withTimezone: true, precision: 3, mode: "date" })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updatedAt", { withTimezone: true, precision: 3, mode: "date" })
      .notNull()
      .defaultNow()
      .$onUpdate(() => sql`now()`),
  };
}

// ─── Stock master ───────────────────────────────────────────────────────────

export const stock = seedbook.table(
  "Stock",
  {
    market: text("market").notNull(),
    ticker: text("ticker").notNull(),
    name: text("name").notNull(),
    currency: text("currency").notNull().default("KRW"),
    sector: text("sector"),
    // 종목 종류 — 네이버 stockEndType 그대로 ("stock" | "etf" | "etn" …). 호가 단위가 종류마다
    // 다르다. 크롤러가 아직 채우지 않은 종목이면 null.
    securityType: text("securityType"),
    isActive: boolean("isActive").notNull().default(true),
    createdAt: timestamp("createdAt", { withTimezone: true, precision: 3, mode: "date" })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updatedAt", { withTimezone: true, precision: 3, mode: "date" })
      .notNull()
      .defaultNow()
      .$onUpdate(() => sql`now()`),
  },
  (t) => [
    primaryKey({ columns: [t.market, t.ticker], name: "Stock_pkey" }),
    index("Stock_market_idx").on(t.market),
    index("Stock_isActive_idx").on(t.isActive),
    index("Stock_name_idx").on(t.name),
  ]
);

export const stockPrice = seedbook.table(
  "StockPrice",
  {
    id: serial("id").primaryKey(),
    stockMarket: text("stockMarket").notNull(),
    stockTicker: text("stockTicker").notNull(),
    // KST 자정 기준 trading day. timestamptz(3).
    date: timestamp("date", { withTimezone: true, precision: 3, mode: "date" }).notNull(),
    open: bigint("open", { mode: "number" }).notNull(),
    high: bigint("high", { mode: "number" }).notNull(),
    low: bigint("low", { mode: "number" }).notNull(),
    close: bigint("close", { mode: "number" }).notNull(),
    volume: bigint("volume", { mode: "number" }).notNull(),
    marketCap: bigint("marketCap", { mode: "number" }),
    change: bigint("change", { mode: "number" }),
  },
  (t) => [
    uniqueIndex("StockPrice_stockMarket_stockTicker_date_key").on(
      t.stockMarket,
      t.stockTicker,
      t.date
    ),
    index("StockPrice_date_idx").on(t.date),
    index("StockPrice_stockMarket_stockTicker_idx").on(t.stockMarket, t.stockTicker),
  ]
);

/**
 * 장중 현재가 캐시 (종목당 1행). web 의 `/api/stocks/prices` 가 요청 시 네이버 실시간
 * 시세를 조회해 upsert 하고, 같은 종목을 다른 사용자가 짧은 시간 안에 다시 물으면
 * 이 행을 그대로 쓴다. 일봉 확정값은 여전히 `StockPrice` 가 소스 오브 트루스.
 */
export const stockQuote = seedbook.table(
  "StockQuote",
  {
    market: text("market").notNull(),
    ticker: text("ticker").notNull(),
    price: bigint("price", { mode: "number" }).notNull(),
    /** 소스가 알려준 시장 상태 (예: OPEN, CLOSE). */
    marketStatus: text("marketStatus").notNull(),
    /** 소스가 알려준 마지막 체결 시각. */
    tradedAt: timestamp("tradedAt", { withTimezone: true, precision: 3, mode: "date" }).notNull(),
    /** 우리가 소스에서 가져온 시각. 캐시 만료 판단용. */
    fetchedAt: timestamp("fetchedAt", { withTimezone: true, precision: 3, mode: "date" }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.market, t.ticker], name: "StockQuote_pkey" })]
);

// ─── Better Auth (Kakao login) ──────────────────────────────────────────────

export const user = seedbook.table("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  image: text("image"),
  createdAt: timestamp("createdAt", { withTimezone: true, precision: 3, mode: "date" }).notNull(),
  updatedAt: timestamp("updatedAt", { withTimezone: true, precision: 3, mode: "date" }).notNull(),
});

export const session = seedbook.table("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expiresAt", { withTimezone: true, precision: 3, mode: "date" }).notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("createdAt", { withTimezone: true, precision: 3, mode: "date" }).notNull(),
  updatedAt: timestamp("updatedAt", { withTimezone: true, precision: 3, mode: "date" }).notNull(),
  ipAddress: text("ipAddress"),
  userAgent: text("userAgent"),
  userId: text("userId")
    .notNull()
    .references(() => user.id, { onDelete: "cascade", onUpdate: "cascade" }),
});

export const account = seedbook.table("account", {
  id: text("id").primaryKey(),
  accountId: text("accountId").notNull(),
  providerId: text("providerId").notNull(),
  userId: text("userId")
    .notNull()
    .references(() => user.id, { onDelete: "cascade", onUpdate: "cascade" }),
  accessToken: text("accessToken"),
  refreshToken: text("refreshToken"),
  idToken: text("idToken"),
  accessTokenExpiresAt: timestamp("accessTokenExpiresAt", {
    withTimezone: true,
    precision: 3,
    mode: "date",
  }),
  refreshTokenExpiresAt: timestamp("refreshTokenExpiresAt", {
    withTimezone: true,
    precision: 3,
    mode: "date",
  }),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("createdAt", { withTimezone: true, precision: 3, mode: "date" }).notNull(),
  updatedAt: timestamp("updatedAt", { withTimezone: true, precision: 3, mode: "date" }).notNull(),
});

export const verification = seedbook.table("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expiresAt", { withTimezone: true, precision: 3, mode: "date" }).notNull(),
  createdAt: timestamp("createdAt", { withTimezone: true, precision: 3, mode: "date" }),
  updatedAt: timestamp("updatedAt", { withTimezone: true, precision: 3, mode: "date" }),
});

/**
 * 생체 인증 로그인 기기 자격 증명 (네이티브 앱). 앱이 Keychain/Keystore 에 생체 인증으로 잠가 둔
 * 토큰의 해시만 둔다 — 토큰 원문은 서버에 남기지 않는다. 기능을 끄거나 오래 쓰지 않으면 행을
 * 지운다 (`apps/server/src/device-credentials/`). `sessionId` 는 이 자격 증명을 마지막으로 쓴 세션
 * (발급·생체 인증 로그인) — 그 세션을 로그아웃하면 지운다. 세션이 그냥 만료돼도 남아야 해서 FK 를 걸지 않는다.
 */
export const deviceCredential = seedbook.table(
  "device_credential",
  {
    id: text("id").primaryKey(),
    userId: text("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade", onUpdate: "cascade" }),
    tokenHash: text("tokenHash").notNull(),
    sessionId: text("sessionId"),
    userAgent: text("userAgent"),
    createdAt: timestamp("createdAt", { withTimezone: true, precision: 3, mode: "date" }).notNull(),
    lastUsedAt: timestamp("lastUsedAt", {
      withTimezone: true,
      precision: 3,
      mode: "date",
    }).notNull(),
  },
  (t) => [
    index("device_credential_userId_idx").on(t.userId),
    index("device_credential_sessionId_idx").on(t.sessionId),
  ]
);

/**
 * 푸시 알림을 받을 기기 (네이티브 앱, `apps/server/src/push/`). 앱이 로그인한 세션으로 등록하고, 그 세션
 * 행이 지워지면(로그아웃·탈퇴) 행도 지워진다. 같은 토큰을 다른 계정이 등록하면 옛 세션이 끝났을 때(지워졌거나
 * 만료됐을 때)만 그 계정으로 옮긴다.
 * `kinds` 는 서버가 보내는 종류 중 이 기기에서 켠 것 (`@seedbook/domain/notifications`).
 */
export const pushDevice = seedbook.table(
  "push_device",
  {
    token: text("token").primaryKey(),
    userId: text("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade", onUpdate: "cascade" }),
    sessionId: text("sessionId")
      .notNull()
      .references(() => session.id, { onDelete: "cascade", onUpdate: "cascade" }),
    // "ios" | "android"
    platform: text("platform").notNull(),
    // 앱 번들 ID (APNs topic). 운영 앱 `ing.boogie.seedbook`, 개발용 앱 `ing.boogie.seedbook.dev`.
    appId: text("appId").notNull(),
    // APNs 환경: "production" | "sandbox" (개발용 앱).
    environment: text("environment").notNull(),
    kinds: text("kinds").array().notNull().default(sql`ARRAY[]::text[]`),
    createdAt: timestamp("createdAt", { withTimezone: true, precision: 3, mode: "date" })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updatedAt", { withTimezone: true, precision: 3, mode: "date" })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("push_device_userId_idx").on(t.userId)]
);

/**
 * 자산 알림 기록 (목표 도달·비중 이탈·리밸런싱) — 이름은 예전 그대로지만 푸시를 보냈는지와 상관없이 cloud 사용자에게
 * 남긴 알림이다 (받을 기기가 있으면 푸시로도 보낸다). 같은 알림을 두 번 남기지 않고(`key`), 사용자당 하루 1건을
 * 넘기지 않는다(`date`). 알림함(`/api/me/notifications`)이 읽는다: 알림 하나마다 그 알림만의 문구(`title`·`body`)와
 * 눌렀을 때 열 화면(`portfolioId`·`rebalancingId`), 읽은 시각(`readAt`). 문구가 없는 행(알림함 전에 보낸 것)은
 * 알림함에 없다. 공지는 `notice` 에 따로 둔다.
 */
export const pushNotificationLog = seedbook.table(
  "push_notification_log",
  {
    userId: text("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade", onUpdate: "cascade" }),
    // 중복 방지 키 (예: `goal:<portfolioId>:<season>:<stage>`).
    key: text("key").notNull(),
    kind: text("kind").notNull(),
    // 보낸 KST 날짜.
    date: date("date", { mode: "string" }).notNull(),
    createdAt: timestamp("createdAt", { withTimezone: true, precision: 3, mode: "date" })
      .notNull()
      .defaultNow(),
    // 알림함 — 이 알림만의 문구 (묶어서 보냈어도 하나씩).
    title: text("title"),
    body: text("body"),
    // 눌렀을 때 열 화면 (`@seedbook/domain/notifications` `NotificationData`).
    portfolioId: uuid("portfolioId"),
    rebalancingId: uuid("rebalancingId"),
    readAt: timestamp("readAt", { withTimezone: true, precision: 3, mode: "date" }),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.key], name: "push_notification_log_pkey" }),
    index("push_notification_log_userId_date_idx").on(t.userId, t.date),
    index("push_notification_log_userId_createdAt_idx").on(t.userId, t.createdAt),
  ]
);

/**
 * 공지 — 운영자가 내는 알림 (운영 명령 `notice:publish`, `apps/server/src/push/notices.ts`). 사용자마다 행을 복사하지
 * 않는다: 가입한 뒤(`user.createdAt` ≤ `publishedAt`) 낸 공지가 저장 방식과 상관없이 모든 사용자의 알림함에 보이고,
 * 읽음은 `notice_read` 에 둔다. `push` 면 공지를 등록한 기기(`push_device.kinds` 의 `notice`)에 푸시로도 보냈다.
 * 본문은 카탈로그 문구가 아니라 데이터다 — 낼 때 문구 규칙으로 검사한다.
 */
export const notice = seedbook.table(
  "notice",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    // 눌렀을 때 브라우저로 열 https 주소 (없으면 알림함에서 읽기만).
    url: text("url"),
    // 푸시로도 냈는지, 보낸 시각.
    push: boolean("push").notNull().default(false),
    pushedAt: timestamp("pushedAt", { withTimezone: true, precision: 3, mode: "date" }),
    publishedAt: timestamp("publishedAt", { withTimezone: true, precision: 3, mode: "date" })
      .notNull()
      .defaultNow(),
    createdAt: timestamp("createdAt", { withTimezone: true, precision: 3, mode: "date" })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("notice_publishedAt_idx").on(t.publishedAt)]
);

/** 사용자가 읽은 공지 (`notice`). 행이 없으면 읽지 않은 것. */
export const noticeRead = seedbook.table(
  "notice_read",
  {
    userId: text("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade", onUpdate: "cascade" }),
    noticeId: text("noticeId")
      .notNull()
      .references(() => notice.id, { onDelete: "cascade", onUpdate: "cascade" }),
    readAt: timestamp("readAt", { withTimezone: true, precision: 3, mode: "date" }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.noticeId], name: "notice_read_pkey" })]
);

/**
 * 알림 설정 (계정에 하나, `/api/me/notification-settings`). 동기화 레코드가 아니다 — 저장소 모드와 상관없이
 * 서버에 둔다. 행이 없으면 기본값 (`@seedbook/domain/notifications` `DEFAULT_NOTIFICATION_SETTINGS`).
 */
export const notificationSetting = seedbook.table("notification_setting", {
  userId: text("userId")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade", onUpdate: "cascade" }),
  goal: boolean("goal").notNull().default(true),
  drift: boolean("drift").notNull().default(true),
  // 계속 벗어나 있으면 다시 보낼지 (`DRIFT_REPEATS`: "once" | "daily" | "every3days" | "weekly").
  driftRepeat: text("driftRepeat").notNull().default("once"),
  rebalancing: boolean("rebalancing").notNull().default(true),
  // 비중 이탈 알림을 끈 포트폴리오 id.
  mutedPortfolioIds: uuid("mutedPortfolioIds").array().notNull().default(sql`ARRAY[]::uuid[]`),
  createdAt: timestamp("createdAt", { withTimezone: true, precision: 3, mode: "date" })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updatedAt", { withTimezone: true, precision: 3, mode: "date" })
    .notNull()
    .defaultNow(),
});

/**
 * 서버가 매일 종가로 판정한 포트폴리오 비중 이탈 상태 (비중 이탈 알림용, `packages/database/src/push/`).
 * 앱의 식물 시듦(기기 상태)과 따로 둔다 — 서버는 식물·자산 필드를 쓰지 않는다.
 * cloud 모드 사용자의 포트폴리오를 기록한다.
 */
export const driftNotificationState = seedbook.table(
  "drift_notification_state",
  {
    userId: text("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade", onUpdate: "cascade" }),
    portfolioId: uuid("portfolioId").notNull(),
    // 이번 이탈을 시작한 KST 날짜. 기준 안이면 null.
    driftSince: date("driftSince", { mode: "string" }),
    // 마지막으로 기준 안이라고 판정한 KST 날짜.
    lastOkOn: date("lastOkOn", { mode: "string" }),
    // 이번 이탈에서 마지막으로 알린 차례 — 벗어난 지 며칠째 (`dueDriftDays`). 아직 안 알렸으면 null.
    notifiedDays: integer("notifiedDays"),
    updatedAt: timestamp("updatedAt", { withTimezone: true, precision: 3, mode: "date" })
      .notNull()
      .defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.portfolioId], name: "drift_notification_state_pkey" })]
);

/**
 * 약관·개인정보 동의 기록. 문서의 버전마다 한 행이라 개정 뒤 다시 동의해도 이전 기록이 남는다.
 * 버전은 `legal_document` 의 (document, version). IP·기기 정보는 두지 않는다.
 */
export const userConsent = seedbook.table(
  "user_consent",
  {
    userId: text("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade", onUpdate: "cascade" }),
    // "terms" | "privacy"
    document: text("document").notNull(),
    version: text("version").notNull(),
    agreedAt: timestamp("agreedAt", { withTimezone: true, precision: 3, mode: "date" }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.document, t.version], name: "user_consent_pkey" })]
);

/**
 * 공개한 약관·개인정보처리방침 버전. 레포(`src/legal/`)에서 쓰고 `db:legal:publish` 가 넣는다.
 * 공개한 행은 고치지 않는다 — 바꾸려면 새 버전을 추가한다. 시행일(KST)이 지난 버전 중 가장 늦은 것이
 * 현재 버전이다.
 */
export const legalDocument = seedbook.table(
  "legal_document",
  {
    // "terms" | "privacy"
    document: text("document").notNull(),
    version: text("version").notNull(),
    title: text("title").notNull(),
    // 작은 마크다운 (`src/legal/markdown.ts`). HTML 은 쓰지 않는다.
    body: text("body").notNull(),
    // 바뀐 내용 요약. 첫 버전은 null.
    summary: text("summary"),
    effectiveDate: date("effectiveDate", { mode: "string" }).notNull(),
    requiresConsent: boolean("requiresConsent").notNull(),
    publishedAt: timestamp("publishedAt", {
      withTimezone: true,
      precision: 3,
      mode: "date",
    }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.document, t.version], name: "legal_document_pkey" }),
    uniqueIndex("legal_document_document_effectiveDate_key").on(t.document, t.effectiveDate),
  ]
);

// ─── Investments ────────────────────────────────────────────────────────────

export const investmentAccount = seedbook.table(
  "investment_account",
  {
    id: uuid("id").primaryKey(),
    userId: text("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade", onUpdate: "cascade" }),
    accountName: text("accountName").notNull(),
    // 계좌 종류 코드 (나라별 표 `ACCOUNT_KINDS_BY_COUNTRY` — KR: "general" | "isa" | "irp" | "pension" |
    // "other", 옛 값 "foreign". 값이 늘 수 있다).
    accountKind: text("accountKind").notNull().default("general"),
    // 투자 원금 (계좌 통화 최소 단위 정수, 지금은 원).
    principal: bigint("principal", { mode: "number" }).notNull().default(0),
    color: text("color").notNull(),
    // 이 계좌가 연결된 포트폴리오 (연결의 원본). 한 계좌는 최대 하나의 포트폴리오에만 연결된다.
    portfolioId: uuid("portfolioId").references((): AnyPgColumn => portfolio.id, {
      onDelete: "set null",
      onUpdate: "cascade",
    }),
    // 계좌가 있는 나라 (ISO 3166-1 alpha-2, 값이 늘 수 있다). 계좌 종류 표·계좌 통화를 정한다.
    country: text("country").notNull().default("KR"),
    ...syncColumns(),
    changeSeq: changeSeqColumn(),
    createdAt: timestamp("createdAt", { withTimezone: true, precision: 3, mode: "date" })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updatedAt", { withTimezone: true, precision: 3, mode: "date" })
      .notNull()
      .defaultNow()
      .$onUpdate(() => sql`now()`),
  },
  (t) => [
    index("investment_account_userId_idx").on(t.userId),
    index("investment_account_portfolioId_idx").on(t.portfolioId),
    index("investment_account_userId_updatedAt_idx").on(t.userId, t.updatedAt),
    index("investment_account_userId_changeSeq_idx").on(t.userId, t.changeSeq),
  ]
);

export const stockHolding = seedbook.table(
  "stock_holding",
  {
    id: uuid("id").primaryKey(),
    accountId: uuid("accountId")
      .notNull()
      .references(() => investmentAccount.id, { onDelete: "cascade", onUpdate: "cascade" }),
    market: text("market").notNull(),
    ticker: text("ticker").notNull(),
    name: text("name").notNull(),
    quantity: doublePrecision("quantity").notNull(),
    ...childSyncColumns(),
  },
  (t) => [
    index("stock_holding_accountId_idx").on(t.accountId),
    index("stock_holding_userId_changeSeq_idx").on(t.userId, t.changeSeq),
  ]
);

export const cashItem = seedbook.table(
  "cash_item",
  {
    id: uuid("id").primaryKey(),
    accountId: uuid("accountId")
      .notNull()
      .references(() => investmentAccount.id, { onDelete: "cascade", onUpdate: "cascade" }),
    label: text("label").notNull(),
    amount: bigint("amount", { mode: "number" }).notNull(),
    ...childSyncColumns(),
  },
  (t) => [
    index("cash_item_accountId_idx").on(t.accountId),
    index("cash_item_userId_changeSeq_idx").on(t.userId, t.changeSeq),
  ]
);

/**
 * 계좌별 하루 평가 기록 (주말·휴일 포함 하루 하나). cloud 모드 사용자의 서버 계좌로 계산해 넣는다 — 서버 스케줄러의
 * 매일 23:59 작업과, 동기화 push 가 금액을 바꾼 뒤 그 사용자만 (`src/account-snapshots.ts`, 같은 날 다시 돌면 덮어써
 * 23:59 값이 그날 마지막 값). 왜 바뀌었는지는 `account_value_event`. 사용자 합계는 계좌를 더해 구한다. 금액은 원.
 */
export const investmentAccountSnapshot = seedbook.table(
  "investment_account_snapshot",
  {
    accountId: uuid("accountId")
      .notNull()
      .references(() => investmentAccount.id, { onDelete: "cascade", onUpdate: "cascade" }),
    userId: text("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade", onUpdate: "cascade" }),
    // 기록한 KST 날짜.
    date: date("date", { mode: "string" }).notNull(),
    // 보유 종목 × 그날(없으면 직전) 종가 합. 가격을 못 찾은 종목은 빠진다.
    stockValue: bigint("stockValue", { mode: "number" }).notNull(),
    // 현금 항목 합. 강제 매수 등으로 음수일 수 있다.
    cashValue: bigint("cashValue", { mode: "number" }).notNull(),
    totalValue: bigint("totalValue", { mode: "number" }).notNull(),
    // 종목코드가 있는 보유 종목 수와 그중 가격을 못 찾은 수.
    holdingCount: integer("holdingCount").notNull(),
    missingPriceCount: integer("missingPriceCount").notNull(),
    // 쓴 종가 중 가장 오래된 날짜. `date` 보다 이르면 일부 종목은 직전 종가로 계산했다. 종목이 없으면 null.
    oldestPriceDate: date("oldestPriceDate", { mode: "string" }),
    createdAt: timestamp("createdAt", { withTimezone: true, precision: 3, mode: "date" })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updatedAt", { withTimezone: true, precision: 3, mode: "date" })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.accountId, t.date], name: "investment_account_snapshot_pkey" }),
    index("investment_account_snapshot_userId_date_idx").on(t.userId, t.date),
  ]
);

/**
 * 계좌 금액을 바꾼 사용자 행동 하나 (변경 이벤트 기록, 모양·종류는 `@seedbook/domain/v1/account-value-event-record`).
 * 일별 기록과 달리 덮어쓰지 않고 쌓인다 — 그날 기록이 왜 바뀌었는지 남긴다. cloud 모드에서 동기화 push 가 실제로
 * 바꾼 계좌·보유·현금에서 만들고(`apps/server/src/account-snapshots/value-events.ts`), local 모드 기기의 이벤트는
 * 모드를 바꿀 때 올라온다 (`/api/account-value-events`, 같은 id 는 한 번). `accountId`·`portfolioId` 는 외래 키를 두지
 * 않는다 — 기기에서 지운 계좌의 이벤트도 남는다. 수량은 소수일 수 있어 `before`·`after` 는 double, 금액은 원.
 */
export const accountValueEvent = seedbook.table(
  "account_value_event",
  {
    id: uuid("id").primaryKey(),
    userId: text("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade", onUpdate: "cascade" }),
    accountId: uuid("accountId").notNull(),
    portfolioId: uuid("portfolioId"),
    // 일어난 KST 날짜.
    date: date("date", { mode: "string" }).notNull(),
    occurredAt: timestamp("occurredAt", {
      withTimezone: true,
      precision: 3,
      mode: "date",
    }).notNull(),
    kind: text("kind").notNull(),
    market: text("market"),
    ticker: text("ticker"),
    name: text("name"),
    before: doublePrecision("before"),
    after: doublePrecision("after"),
    totalValue: bigint("totalValue", { mode: "number" }),
    createdAt: timestamp("createdAt", { withTimezone: true, precision: 3, mode: "date" })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("account_value_event_userId_date_idx").on(t.userId, t.date),
    index("account_value_event_accountId_date_idx").on(t.accountId, t.date),
    index("account_value_event_portfolioId_date_idx").on(t.portfolioId, t.date),
  ]
);

// ─── Portfolios ─────────────────────────────────────────────────────────────

export const portfolio = seedbook.table(
  "portfolio",
  {
    id: uuid("id").primaryKey(),
    userId: text("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade", onUpdate: "cascade" }),
    name: text("name").notNull(),
    color: text("color").notNull(),
    // 이격률 계산 방식: "relative" (목표 대비 비율, 기본) | "absolute" (%p 차이).
    driftMode: text("driftMode")
      .$type<(typeof DRIFT_MODES)[number]>()
      .notNull()
      .default("relative"),
    driftThresholdPercent: doublePrecision("driftThresholdPercent").notNull().default(5),
    ...syncColumns(),
    changeSeq: changeSeqColumn(),
    sortKey: sortKeyColumn(),
    createdAt: timestamp("createdAt", { withTimezone: true, precision: 3, mode: "date" })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updatedAt", { withTimezone: true, precision: 3, mode: "date" })
      .notNull()
      .defaultNow()
      .$onUpdate(() => sql`now()`),
  },
  (t) => [
    index("portfolio_userId_idx").on(t.userId),
    index("portfolio_userId_updatedAt_idx").on(t.userId, t.updatedAt),
    index("portfolio_userId_changeSeq_idx").on(t.userId, t.changeSeq),
  ]
);

/**
 * 포트폴리오별 하루 총액 기록. 계좌 기록과 같은 때(매일 23:59 작업·금액을 바꾼 push 뒤) 계좌 기록 다음에 cloud 모드
 * 사용자의 삭제되지 않은 포트폴리오마다 그날 연결된 계좌의 총액(보유 종목 × 그날 종가 + 현금, 포트폴리오 화면 총액과 같은 식)을 더해 넣는다
 * (`src/portfolio-snapshots.ts`, 같은 날 다시 돌면 덮어씀). 총액이 0원인 날은 남기지 않는다. 금액은 원.
 * 지운 포트폴리오(톰스톤)의 기록은 계좌 기록처럼 남는다.
 */
export const portfolioSnapshot = seedbook.table(
  "portfolio_snapshot",
  {
    portfolioId: uuid("portfolioId")
      .notNull()
      .references(() => portfolio.id, { onDelete: "cascade", onUpdate: "cascade" }),
    userId: text("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade", onUpdate: "cascade" }),
    // 기록한 KST 날짜.
    date: date("date", { mode: "string" }).notNull(),
    totalValue: bigint("totalValue", { mode: "number" }).notNull(),
    createdAt: timestamp("createdAt", { withTimezone: true, precision: 3, mode: "date" })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updatedAt", { withTimezone: true, precision: 3, mode: "date" })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.portfolioId, t.date], name: "portfolio_snapshot_pkey" }),
    index("portfolio_snapshot_userId_date_idx").on(t.userId, t.date),
  ]
);

export const portfolioAllocation = seedbook.table(
  "portfolio_allocation",
  {
    id: uuid("id").primaryKey(),
    portfolioId: uuid("portfolioId")
      .notNull()
      .references(() => portfolio.id, { onDelete: "cascade", onUpdate: "cascade" }),
    market: text("market").notNull(),
    ticker: text("ticker").notNull(),
    name: text("name").notNull(),
    targetPercent: doublePrecision("targetPercent").notNull(),
    ...childSyncColumns(),
  },
  (t) => [
    index("portfolio_allocation_portfolioId_idx").on(t.portfolioId),
    index("portfolio_allocation_userId_changeSeq_idx").on(t.userId, t.changeSeq),
  ]
);

// ─── Portfolio goals ────────────────────────────────────────────────────────

/**
 * 목표 (동기화 v2 `goal` 레코드) — 포트폴리오의 목표 한 건 (씨앗을 심어 열매를 수확하기까지).
 * id = uuidv5(portfolioId, `goal:<seq>`) (클라이언트가 만든다). 포트폴리오를 지우면 함께 톰스톤된다.
 * 진행 중 목표는 `endedAt` 이 null 이다.
 */
export const portfolioGoal = seedbook.table(
  "portfolio_goal",
  {
    id: uuid("id").primaryKey(),
    portfolioId: uuid("portfolioId")
      .notNull()
      .references(() => portfolio.id, { onDelete: "cascade", onUpdate: "cascade" }),
    // 포트폴리오 안의 순번 (1부터).
    seq: integer("seq").notNull(),
    // 단계 목표 [{ amount, reachedAt }] (최대 5개, 마지막이 목표 금액). 이룬 단계만 reachedAt 이 있다.
    stages: jsonb("stages").$type<Array<{ amount: number; reachedAt: string | null }>>().notNull(),
    // 단계 목표를 나눈 출발 금액 (원, 심을 때의 평가금액).
    startValue: bigint("startValue", { mode: "number" }),
    // 심은 시각 (목표 시작일).
    startedAt: timestamp("startedAt", { withTimezone: true, precision: 3, mode: "date" }),
    // 수확한 시각. null 이면 진행 중.
    endedAt: timestamp("endedAt", { withTimezone: true, precision: 3, mode: "date" }),
    // 식물 종류 ("tree" | "fern", 값이 늘 수 있다). null 이면 포트폴리오 id 해시로 정한다.
    plantKind: text("plantKind"),
    ...childSyncColumns(),
  },
  (t) => [
    index("portfolio_goal_portfolioId_idx").on(t.portfolioId),
    index("portfolio_goal_userId_changeSeq_idx").on(t.userId, t.changeSeq),
  ]
);

/**
 * 이루면 하고 싶은 일 (동기화 v2 `wish` 레코드) — 목표의 하위. 적거나 고칠 때마다 한 줄, 가장 최근 줄이 지금
 * 소원이다. 목표를 지우면 함께 톰스톤된다.
 */
export const goalWish = seedbook.table(
  "goal_wish",
  {
    id: uuid("id").primaryKey(),
    goalId: uuid("goalId")
      .notNull()
      .references(() => portfolioGoal.id, { onDelete: "cascade", onUpdate: "cascade" }),
    text: text("text").notNull(),
    // 적은 시각 (옛 소원은 null 일 수 있다).
    writtenAt: timestamp("writtenAt", { withTimezone: true, precision: 3, mode: "date" }),
    // "했어요" 로 표시한 시각.
    doneAt: timestamp("doneAt", { withTimezone: true, precision: 3, mode: "date" }),
    ...childSyncColumns(),
  },
  (t) => [
    index("goal_wish_goalId_idx").on(t.goalId),
    index("goal_wish_userId_changeSeq_idx").on(t.userId, t.changeSeq),
  ]
);

// ─── Rebalancing ────────────────────────────────────────────────────────────

/**
 * 포트폴리오의 비중을 맞춘 한 번 (동기화 v2 `rebalancing` 레코드, v7). 걸린 계좌는 `rebalancing_account`, 계좌 안
 * 포트폴리오 종목마다 할 일 `rebalancing_task`, 할 일의 주문은 `rebalancing_order`. 계좌/포트폴리오가 지워져도
 * 기록은 남도록 FK 대신 id 와 이름을 함께 보관한다. 진행 중·완료·중단은 `status` (사용자가 끝낸 결정).
 */
export const rebalancing = seedbook.table(
  "rebalancing",
  {
    id: uuid("id").primaryKey(),
    userId: text("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade", onUpdate: "cascade" }),
    portfolioId: uuid("portfolioId").notNull(),
    portfolioName: text("portfolioName").notNull(),
    // "in_progress" | "completed" | "stopped" (값이 늘 수 있다).
    status: text("status").notNull().default("in_progress"),
    startedAt: timestamp("startedAt", { withTimezone: true, precision: 3, mode: "date" }).notNull(),
    endedAt: timestamp("endedAt", { withTimezone: true, precision: 3, mode: "date" }),
    // 중단 이유 "user" | "account_changed" | "target_changed" (값이 늘 수 있다). 중단일 때만.
    stopReason: text("stopReason"),
    ...syncColumns(),
    changeSeq: changeSeqColumn(),
    createdAt: timestamp("createdAt", { withTimezone: true, precision: 3, mode: "date" })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updatedAt", { withTimezone: true, precision: 3, mode: "date" })
      .notNull()
      .defaultNow()
      .$onUpdate(() => sql`now()`),
  },
  (t) => [
    index("rebalancing_userId_status_idx").on(t.userId, t.status),
    index("rebalancing_userId_changeSeq_idx").on(t.userId, t.changeSeq),
  ]
);

/**
 * 리밸런싱에 걸린 계좌 하나 (동기화 v2 `rebalancingAccount` 레코드). id = uuidv5(rebalancingId, accountId).
 * 계좌가 지워져도 기록이 남도록 `accountId` 는 FK 가 아니라 기록이다. 시작 예수금(`startCash`)은 시작 스냅샷.
 */
export const rebalancingAccount = seedbook.table(
  "rebalancing_account",
  {
    id: uuid("id").primaryKey(),
    rebalancingId: uuid("rebalancingId")
      .notNull()
      .references(() => rebalancing.id, { onDelete: "cascade", onUpdate: "cascade" }),
    accountId: uuid("accountId").notNull(),
    accountName: text("accountName").notNull(),
    startCash: bigint("startCash", { mode: "number" }).notNull(),
    tradableAmount: bigint("tradableAmount", { mode: "number" }).notNull(),
    applied: boolean("applied").notNull().default(false),
    ...childSyncColumns(),
  },
  (t) => [
    index("rebalancing_account_rebalancingId_idx").on(t.rebalancingId),
    index("rebalancing_account_userId_changeSeq_idx").on(t.userId, t.changeSeq),
  ]
);

/**
 * 리밸런싱 할 일 (동기화 v2 `rebalancingTask` 레코드) — 계좌 줄 아래 포트폴리오 종목 하나 (사고팔 것이 없으면
 * `hold`). id = uuidv5(rebalancingAccountId, allocationId). 목표 비중·보유 수량·시세·권장 매매는 시작 스냅샷,
 * 진행 상태는 주문으로 계산한다.
 */
export const rebalancingTask = seedbook.table(
  "rebalancing_task",
  {
    id: uuid("id").primaryKey(),
    rebalancingAccountId: uuid("rebalancingAccountId")
      .notNull()
      .references(() => rebalancingAccount.id, { onDelete: "cascade", onUpdate: "cascade" }),
    allocationId: uuid("allocationId").notNull(),
    market: text("market").notNull(),
    ticker: text("ticker").notNull(),
    name: text("name").notNull(),
    targetPercent: doublePrecision("targetPercent").notNull(),
    startQuantity: doublePrecision("startQuantity").notNull(),
    action: text("action").$type<(typeof REBALANCING_TASK_ACTIONS)[number]>().notNull(),
    amount: bigint("amount", { mode: "number" }).notNull(),
    price: doublePrecision("price"),
    quantity: doublePrecision("quantity"),
    priceAsOf: timestamp("priceAsOf", { withTimezone: true, precision: 3, mode: "date" }),
    priceKind: text("priceKind").$type<(typeof STOCK_PRICE_KINDS)[number]>(),
    resultPrice: doublePrecision("resultPrice"),
    ...childSyncColumns(),
  },
  (t) => [
    index("rebalancing_task_rebalancingAccountId_idx").on(t.rebalancingAccountId),
    index("rebalancing_task_userId_changeSeq_idx").on(t.userId, t.changeSeq),
  ]
);

/**
 * 리밸런싱 주문 (동기화 v2 `rebalancingOrder` 레코드) — 할 일 하나에 증권사 주문 여러 개. id = 기기가 만든
 * uuid v7. 체결 수량·금액은 누적 (평균가 = 금액 ÷ 수량), 취소해도 체결된 것은 남는다.
 */
export const rebalancingOrder = seedbook.table(
  "rebalancing_order",
  {
    id: uuid("id").primaryKey(),
    rebalancingTaskId: uuid("rebalancingTaskId")
      .notNull()
      .references(() => rebalancingTask.id, { onDelete: "cascade", onUpdate: "cascade" }),
    quantity: doublePrecision("quantity").notNull(),
    price: doublePrecision("price").notNull(),
    filledQuantity: doublePrecision("filledQuantity").notNull().default(0),
    filledAmount: bigint("filledAmount", { mode: "number" }).notNull().default(0),
    // "open" | "filled" | "cancelled" (값이 늘 수 있다).
    status: text("status").notNull().default("open"),
    orderedAt: timestamp("orderedAt", { withTimezone: true, precision: 3, mode: "date" }).notNull(),
    ...childSyncColumns(),
  },
  (t) => [
    index("rebalancing_order_rebalancingTaskId_idx").on(t.rebalancingTaskId),
    index("rebalancing_order_userId_changeSeq_idx").on(t.userId, t.changeSeq),
  ]
);

/**
 * 사용자별 동기화 변경 번호 (설계 §4.4). 쓰기 트랜잭션이 이 행을 올려(`reserveChangeSeqs`)
 * 받은 번호를 바꾼 레코드의 `changeSeq` 에 넣는다 — 행 잠금이 사용자별 직렬화를 겸한다.
 */
export const userSyncState = seedbook.table("user_sync_state", {
  userId: text("userId")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade", onUpdate: "cascade" }),
  seq: bigint("seq", { mode: "number" }).notNull().default(0),
});

// ─── User preferences ───────────────────────────────────────────────────────

export const userPreference = seedbook.table("user_preference", {
  userId: text("userId")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade", onUpdate: "cascade" }),
  holdingsSortOption: text("holdingsSortOption").notNull().default("evalDesc"),
  // 진행 중 리밸런싱의 매매 정렬 ("nameDesc" | "nameAsc" | "evalDesc" | "evalAsc").
  rebalancingTaskSort: text("rebalancingTaskSort").notNull().default("nameDesc"),
  // 진행 중 리밸런싱에서 접어 둔 매매 섹션 ("pending" | "ordered" | "filled"). 기본은 모두 펼침.
  rebalancingCollapsedSections: text("rebalancingCollapsedSections")
    .array()
    .notNull()
    .default(sql`ARRAY[]::text[]`),
  // 계좌 목록 정렬 ("evalDesc" | "evalAsc").
  accountSortOption: text("accountSortOption").notNull().default("evalDesc"),
  // 포트폴리오 현황 "종목별" 정렬 ("driftDesc" | "evalDesc" | "evalAsc" | "nameAsc" | "nameDesc").
  portfolioStockSortOption: text("portfolioStockSortOption").notNull().default("driftDesc"),
  // 사용자가 선택한 저장소 모드 ("local" | "cloud"). 로그인 시 클라이언트가 이 값을
  // 받아 localStorage 와 동기화한다. 기본 "local" 이라 기존 행도 안전.
  storageMode: text("storageMode").notNull().default("local"),
  // 사용자가 저장소 모드를 직접 고른 시각. null 이면 로그인 뒤 저장 방식 선택 화면을 보여 준다.
  storageModeChosenAt: timestamp("storageModeChosenAt", {
    withTimezone: true,
    precision: 3,
    mode: "date",
  }),
  // 동기화 v2 공통 열 (설정은 사용자당 하나라 id 대신 userId 가 키, 목록 순서 없음).
  ...syncColumns(),
  // 저장 모드를 고를 때(`chooseStorageMode`) 번호 없이 행이 생길 수 있어 기본값 0 을 둔다 — 그 행은 설정 기본값
  // 그대로라 pull 이 건너뛰어도 된다. 저장 모드를 이 표에서 떼어 내면(P9) 다른 표처럼 기본값을 없앤다.
  changeSeq: defaultedChangeSeqColumn(),
  createdAt: timestamp("createdAt", { withTimezone: true, precision: 3, mode: "date" })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updatedAt", { withTimezone: true, precision: 3, mode: "date" })
    .notNull()
    .defaultNow()
    .$onUpdate(() => sql`now()`),
});

// ─── OTA app bundles ────────────────────────────────────────────────────────

/** Postgres `bytea` (postgres-js 는 Buffer 로 주고받는다). */
const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType: () => "bytea",
});

/**
 * OTA 앱 번들 (`@seedbook/domain/app-bundle`, 서버 `apps/server/src/app-bundles/`). 맥의
 * `bundle:local` (`apps/mobile/scripts/bundle-local.ts`) 이 운영자 API 로 올린다. 올리면 beta 채널, `promotedAt` 이 있으면
 * production 채널 (`rolloutPercent` 만큼의 기기), `haltedAt` 이 있으면 어느 채널에도 내주지 않는다.
 */
export const appBundle = seedbook.table(
  "app_bundle",
  {
    // `<커밋 sha 12자>-<run 번호>` (domain `isAppBundleId`).
    id: text("id").primaryKey(),
    // 번들을 만든 코드의 앱 버전과, 돌 수 있는 가장 낮은 바이너리 버전 (semver).
    appVersion: text("appVersion").notNull(),
    minNative: text("minNative").notNull(),
    // 번들을 만든 커밋 sha.
    build: text("build").notNull(),
    // zip 의 SHA-256 (hex) 과 그 값에 대한 RSA 서명 (base64).
    checksum: text("checksum").notNull(),
    signature: text("signature").notNull(),
    size: integer("size").notNull(),
    createdAt: timestamp("createdAt", { withTimezone: true, precision: 3, mode: "date" })
      .notNull()
      .defaultNow(),
    promotedAt: timestamp("promotedAt", { withTimezone: true, precision: 3, mode: "date" }),
    rolloutPercent: integer("rolloutPercent").notNull().default(100),
    haltedAt: timestamp("haltedAt", { withTimezone: true, precision: 3, mode: "date" }),
    haltReason: text("haltReason"),
  },
  (t) => [index("app_bundle_createdAt_idx").on(t.createdAt)]
);

/** 번들 zip 본문. 메타와 나눠 목록·확인 쿼리가 본문을 읽지 않게 한다. 오래된 것은 지운다. */
export const appBundleFile = seedbook.table("app_bundle_file", {
  bundleId: text("bundleId")
    .primaryKey()
    .references(() => appBundle.id, { onDelete: "cascade" }),
  data: bytea("data").notNull(),
});

/**
 * 기기가 보고한 적용 결과 (domain `APP_BUNDLE_OUTCOMES`). 기기(`installId`, 앱 설치마다 무작위)·결과마다
 * 한 행. **더 쓰지 않는다** (2026-12 — 보고는 서버 로그 한 줄만, `routes/app-bundle/reports/route.ts`).
 * 표·기존 행은 지우기 전까지 남겨 둔다 (지우는 마이그레이션은 사용자 승인 뒤 따로).
 */
export const appBundleReport = seedbook.table(
  "app_bundle_report",
  {
    bundleId: text("bundleId")
      .notNull()
      .references(() => appBundle.id, { onDelete: "cascade" }),
    installId: text("installId").notNull(),
    outcome: text("outcome").notNull(),
    createdAt: timestamp("createdAt", { withTimezone: true, precision: 3, mode: "date" })
      .notNull()
      .defaultNow(),
    // 보고가 온 네트워크 (IPv4 /24·IPv6 /48 의 HMAC). IP 는 남기지 않았다. 옛 자동 중단이 서로 다른
    // 네트워크 수를 세는 데 썼다. 이 열 전의 행은 null.
    source: text("source"),
    // 보고에 로그인 세션이 붙어 있었으면 그 사용자 (userId 의 HMAC). 세션 없는 보고는 null.
    // 옛 자동 중단이 사용자당 하나로 세는 데 썼다.
    reporter: text("reporter"),
  },
  (t) => [
    primaryKey({
      columns: [t.bundleId, t.installId, t.outcome],
      name: "app_bundle_report_pkey",
    }),
    index("app_bundle_report_bundleId_source_idx").on(t.bundleId, t.source),
  ]
);

/**
 * 서버 스케줄러의 작업 실행 기록 (`apps/server/src/scheduler`). 작업(`job`)·시간대(`slot`, KST
 * `YYYY-MM-DD HH:MM`)마다 한 행 — 고유 키라 같은 시간대는 한 번만 끝낸다. 서버가 뜰 때 오늘 지난 시간대 중
 * `done` 이 아닌 것을 다시 돌린다. 동시에 도는 서버끼리는 `pg_advisory_xact_lock` 으로 한쪽만 돈다.
 * 사용자와 잇지 않는다.
 */
export const jobRun = seedbook.table(
  "job_run",
  {
    job: text("job").notNull(),
    slot: text("slot").notNull(),
    // "running" | "done" | "failed"
    status: text("status").notNull(),
    // 이 시간대를 시작한 횟수 (다시 돌리면 늘어난다).
    attempts: integer("attempts").notNull().default(1),
    startedAt: timestamp("startedAt", { withTimezone: true, precision: 3, mode: "date" }).notNull(),
    finishedAt: timestamp("finishedAt", { withTimezone: true, precision: 3, mode: "date" }),
    error: text("error"),
  },
  (t) => [primaryKey({ columns: [t.job, t.slot], name: "job_run_pkey" })]
);

// ─── Relations (for Drizzle relational query API) ───────────────────────────

export const userRelations = relations(user, ({ many, one }) => ({
  sessions: many(session),
  accounts: many(account),
  investmentAccounts: many(investmentAccount),
  portfolios: many(portfolio),
  rebalancings: many(rebalancing),
  preference: one(userPreference, { fields: [user.id], references: [userPreference.userId] }),
}));

export const sessionRelations = relations(session, ({ one }) => ({
  user: one(user, { fields: [session.userId], references: [user.id] }),
}));

export const accountRelations = relations(account, ({ one }) => ({
  user: one(user, { fields: [account.userId], references: [user.id] }),
}));

export const investmentAccountRelations = relations(investmentAccount, ({ one, many }) => ({
  user: one(user, { fields: [investmentAccount.userId], references: [user.id] }),
  portfolio: one(portfolio, {
    fields: [investmentAccount.portfolioId],
    references: [portfolio.id],
  }),
  holdings: many(stockHolding),
  cashItems: many(cashItem),
}));

export const stockHoldingRelations = relations(stockHolding, ({ one }) => ({
  account: one(investmentAccount, {
    fields: [stockHolding.accountId],
    references: [investmentAccount.id],
  }),
}));

export const cashItemRelations = relations(cashItem, ({ one }) => ({
  account: one(investmentAccount, {
    fields: [cashItem.accountId],
    references: [investmentAccount.id],
  }),
}));

export const portfolioRelations = relations(portfolio, ({ one, many }) => ({
  user: one(user, { fields: [portfolio.userId], references: [user.id] }),
  allocations: many(portfolioAllocation),
  goals: many(portfolioGoal),
  accounts: many(investmentAccount),
}));

export const rebalancingRelations = relations(rebalancing, ({ one, many }) => ({
  user: one(user, { fields: [rebalancing.userId], references: [user.id] }),
  accounts: many(rebalancingAccount),
}));

export const rebalancingAccountRelations = relations(rebalancingAccount, ({ one, many }) => ({
  rebalancing: one(rebalancing, {
    fields: [rebalancingAccount.rebalancingId],
    references: [rebalancing.id],
  }),
  tasks: many(rebalancingTask),
}));

export const rebalancingTaskRelations = relations(rebalancingTask, ({ one, many }) => ({
  account: one(rebalancingAccount, {
    fields: [rebalancingTask.rebalancingAccountId],
    references: [rebalancingAccount.id],
  }),
  orders: many(rebalancingOrder),
}));

export const rebalancingOrderRelations = relations(rebalancingOrder, ({ one }) => ({
  task: one(rebalancingTask, {
    fields: [rebalancingOrder.rebalancingTaskId],
    references: [rebalancingTask.id],
  }),
}));

export const portfolioAllocationRelations = relations(portfolioAllocation, ({ one }) => ({
  portfolio: one(portfolio, {
    fields: [portfolioAllocation.portfolioId],
    references: [portfolio.id],
  }),
}));

export const portfolioGoalRelations = relations(portfolioGoal, ({ one, many }) => ({
  portfolio: one(portfolio, {
    fields: [portfolioGoal.portfolioId],
    references: [portfolio.id],
  }),
  wishes: many(goalWish),
}));

export const goalWishRelations = relations(goalWish, ({ one }) => ({
  goal: one(portfolioGoal, {
    fields: [goalWish.goalId],
    references: [portfolioGoal.id],
  }),
}));

export const stockRelations = relations(stock, ({ many }) => ({
  prices: many(stockPrice),
}));

export const stockPriceRelations = relations(stockPrice, ({ one }) => ({
  stock: one(stock, {
    fields: [stockPrice.stockMarket, stockPrice.stockTicker],
    references: [stock.market, stock.ticker],
  }),
}));

export const userPreferenceRelations = relations(userPreference, ({ one }) => ({
  user: one(user, { fields: [userPreference.userId], references: [user.id] }),
}));
