import { createHmac, randomBytes } from "node:crypto";

/**
 * `/api` 요청 수 상한 (토큰 버킷, 메모리). 서버가 하나라 한 곳에서 몰리는 요청이 DB·디스크를 다 쓰면 서비스 전체가
 * 느려진다 — 로그인 없이 부르는 라우트는 접속 주소마다, 로그인 사용자 라우트는 세션마다 상한을 둔다.
 * `/api/auth/*` 는 better-auth 의 상한을 쓰니 여기서 보지 않는다.
 *
 * - 버킷 키는 접속 주소·세션 토큰의 HMAC 이다. HMAC 키는 프로세스를 띄울 때 만든 무작위 값이라 어디에도 남지 않고,
 *   재시작하면 이전 키와 이어지지 않는다. 버킷은 메모리에만 있고, 다 찬 버킷(= 쉬는 동안 다시 채워진 버킷)은
 *   지운다. 주소·키를 로그에 남기지 않는다.
 * - 상한을 넘으면 429 + `Retry-After`(초). 앱은 429 를 다른 실패와 같이 다룬다 (OTA 확인은 "받을 것 없음",
 *   동기화는 backoff 재시도).
 */

export interface BucketLimit {
  /** 한 번에 쓸 수 있는 요청 수 (버킷 크기). */
  burst: number;
  /** 초당 다시 채워지는 요청 수. */
  perSecond: number;
}

/**
 * 라우트별 상한. 값은 정상 사용보다 넉넉하게 잡는다 — 통신사 NAT 뒤의 기기 여러 대가 한 주소를 쓴다.
 * - 앱은 시작·다시 열 때마다 `latest` 를 한 번 부르고, 받을 번들이 있을 때만 `files`·`reports` 를 한 번씩 부른다.
 * - `health/deep` 은 업타임 감시가 30초~1분마다 부른다 (결과도 몇 초 메모이즈한다). 배포 확인은 `/api/health` 를 쓴다.
 * - 로그인 사용자 라우트는 동기화 push/pull(변경마다·앱을 열 때)·종목 검색(입력마다)·시세 — 한 세션이 1분에
 *   수십 번이면 많은 편이다. 세션 없이 오는 요청은 주소 단위 상한(아래 `userIp`)을 따른다.
 */
export const RATE_LIMITS = {
  /** 업타임 감시 몇 개가 같은 주소에서 불러도 넉넉하게. */
  healthDeep: { burst: 30, perSecond: 0.5 },
  /** 앱 시작마다 한 번 — NAT 뒤 기기 수십 대가 동시에 열어도. */
  bundleLatest: { burst: 120, perSecond: 2 },
  /** 번들 zip (큰 응답). 새 번들이 나온 날 같은 주소의 기기 여럿이 받아도 — 막히면 다음 실행 때 다시 받는다. */
  bundleFiles: { burst: 30, perSecond: 0.5 },
  /** 번들 적용 결과 보고 (기기·결과마다 한 번). */
  bundleReports: { burst: 60, perSecond: 1 },
  /** 로그인 사용자 라우트, 세션 하나. */
  user: { burst: 300, perSecond: 5 },
  /** 로그인 사용자 라우트, 접속 주소 하나 (세션 여럿·세션 없는 요청 모두). */
  userIp: { burst: 1200, perSecond: 20 },
} as const satisfies Record<string, BucketLimit>;

export type RateLimitName = keyof typeof RATE_LIMITS;

/** 버킷 수가 이보다 많으면 다 찬 버킷을 바로 치운다 (평소에는 {@link SWEEP_INTERVAL_MS} 마다). */
const MAX_BUCKETS = 100_000;
const SWEEP_INTERVAL_MS = 60_000;

interface Bucket {
  tokens: number;
  updatedAt: number;
}

export type TakeResult = { ok: true } | { ok: false; retryAfterSeconds: number };

/** 키별 토큰 버킷 하나. 시간은 `now()`(ms)로 받는다 — 테스트가 시계를 넘긴다. */
export class TokenBuckets {
  private readonly buckets = new Map<string, Bucket>();
  private lastSweep: number;

  constructor(
    private readonly limit: BucketLimit,
    private readonly now: () => number = Date.now
  ) {
    this.lastSweep = now();
  }

  get size(): number {
    return this.buckets.size;
  }

  take(key: string): TakeResult {
    const at = this.now();
    this.sweep(at);
    const bucket = this.buckets.get(key) ?? { tokens: this.limit.burst, updatedAt: at };
    const tokens = this.refilled(bucket, at);
    if (tokens < 1) {
      this.buckets.set(key, { tokens, updatedAt: at });
      return { ok: false, retryAfterSeconds: Math.ceil((1 - tokens) / this.limit.perSecond) };
    }
    this.buckets.set(key, { tokens: tokens - 1, updatedAt: at });
    return { ok: true };
  }

  private refilled(bucket: Bucket, at: number): number {
    const elapsedSeconds = Math.max(0, at - bucket.updatedAt) / 1000;
    return Math.min(this.limit.burst, bucket.tokens + elapsedSeconds * this.limit.perSecond);
  }

  /** 다 찬 버킷은 없는 버킷과 같다 — 지워서 오래 쉰 키를 메모리에 남기지 않는다. */
  private sweep(at: number): void {
    if (at - this.lastSweep < SWEEP_INTERVAL_MS && this.buckets.size < MAX_BUCKETS) return;
    this.lastSweep = at;
    for (const [key, bucket] of this.buckets) {
      if (this.refilled(bucket, at) >= this.limit.burst) this.buckets.delete(key);
    }
    // 그래도 너무 많으면 (짧은 시간에 키가 아주 많이 생김) 비운다 — 메모리가 끝없이 자라지 않게.
    if (this.buckets.size >= MAX_BUCKETS) this.buckets.clear();
  }
}

/** 주소를 알 수 없는 요청(헤더 없음)이 함께 쓰는 버킷. */
export const UNKNOWN_CLIENT = "unknown";
/** `X-Forwarded-For` 에 값이 여러 개인 요청이 함께 쓰는 버킷. */
export const MULTIPLE_CLIENTS = "multiple";

/**
 * 접속 주소. 운영 Caddy 가 채운 `X-Forwarded-For` 하나만 믿는다 (better-auth 와 같은 헤더) — Caddy 는 받은 값을
 * 버리고 접속한 주소 하나로 채우니, 값이 여러 개면 Caddy 를 거치지 않은 요청으로 보고 한 버킷에 모은다.
 * 헤더가 없어도 한 버킷이다 — 헤더를 빼거나 바꿔서 버킷을 나누지 못하게.
 */
export function clientAddress(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.trim() ?? "";
  if (forwarded === "") return UNKNOWN_CLIENT;
  if (forwarded.includes(",")) return MULTIPLE_CLIENTS;
  return forwarded;
}

const SESSION_COOKIE = /(?:^|;\s*)(?:__Secure-)?better-auth\.session_token=([^;]+)/;

/**
 * 요청에 붙은 세션 토큰 (네이티브 앱의 bearer, 브라우저의 세션 쿠키). 없으면 null. 토큰이 맞는지는 보지 않는다 —
 * 라우트가 본다. 그래서 세션 버킷과 함께 주소 버킷도 본다 (토큰을 바꿔 가며 보내도 주소 상한에 걸린다).
 */
export function sessionCredential(request: Request): string | null {
  const authorization = request.headers.get("authorization")?.trim();
  if (authorization) return authorization;
  return request.headers.get("cookie")?.match(SESSION_COOKIE)?.[1] ?? null;
}

/** 버킷 키 — 프로세스마다 새로 만든 비밀값의 HMAC. 원래 값(주소·토큰)은 남지 않는다. */
export function createKeyHasher(secret: Buffer = randomBytes(32)): (value: string) => string {
  return (value) => createHmac("sha256", secret).update(value).digest("hex").slice(0, 32);
}

/** 이 요청이 거치는 버킷들. 하나라도 비면 429. */
export type RateLimitRule = (request: Request) => ReadonlyArray<[RateLimitName, string]>;

const ip =
  (name: RateLimitName): RateLimitRule =>
  (request) => [[name, `ip:${clientAddress(request)}`]];

const signedIn: RateLimitRule = (request) => {
  const credential = sessionCredential(request);
  const address: [RateLimitName, string] = ["userIp", `ip:${clientAddress(request)}`];
  return credential ? [address, ["user", `session:${credential}`]] : [address];
};

/** `/api` 아래 경로 → 상한. `*` 로 끝나면 그 아래 전부. 없는 경로는 상한을 두지 않는다. */
export const RATE_LIMIT_ROUTES: ReadonlyArray<readonly [path: string, rule: RateLimitRule]> = [
  ["/api/health/deep", ip("healthDeep")],
  ["/api/app-bundle/latest", ip("bundleLatest")],
  ["/api/app-bundle/files/*", ip("bundleFiles")],
  ["/api/app-bundle/reports", ip("bundleReports")],
  ["/api/sync/v2/*", signedIn],
  ["/api/stocks/*", signedIn],
];

export function ruleFor(path: string): RateLimitRule | null {
  for (const [pattern, rule] of RATE_LIMIT_ROUTES) {
    if (pattern.endsWith("/*") ? path.startsWith(pattern.slice(0, -1)) : path === pattern) {
      return rule;
    }
  }
  return null;
}

export interface RateLimiterOptions {
  limits?: Record<RateLimitName, BucketLimit>;
  now?: () => number;
  hashKey?: (value: string) => string;
}

/** 라우트별 버킷 모음. 요청을 받아 통과면 null, 넘으면 다시 시도할 때까지의 초. */
export function createRateLimiter({
  limits = RATE_LIMITS,
  now = Date.now,
  hashKey = createKeyHasher(),
}: RateLimiterOptions = {}) {
  const buckets = new Map<RateLimitName, TokenBuckets>();
  const bucketsFor = (name: RateLimitName): TokenBuckets => {
    let found = buckets.get(name);
    if (!found) {
      found = new TokenBuckets(limits[name], now);
      buckets.set(name, found);
    }
    return found;
  };

  return {
    check(request: Request, path: string): { retryAfterSeconds: number } | null {
      const rule = ruleFor(path);
      if (!rule) return null;
      let retryAfterSeconds = 0;
      for (const [name, key] of rule(request)) {
        const result = bucketsFor(name).take(hashKey(key));
        if (!result.ok) retryAfterSeconds = Math.max(retryAfterSeconds, result.retryAfterSeconds);
      }
      return retryAfterSeconds > 0 ? { retryAfterSeconds } : null;
    },
    /** 버킷 수 (테스트용). */
    bucketCount(name: RateLimitName): number {
      return buckets.get(name)?.size ?? 0;
    },
  };
}

export type RateLimiter = ReturnType<typeof createRateLimiter>;

/**
 * 상한을 켤지. 운영(`NODE_ENV=production`)에서 켜고 dev·test 는 끈다. `RATE_LIMIT=on|off` 로 바꿀 수 있다
 * (dev 서버에서 상한을 확인할 때 `RATE_LIMIT=on`).
 */
export function rateLimitEnabled(env: Record<string, string | undefined> = process.env): boolean {
  if (env.RATE_LIMIT === "on") return true;
  if (env.RATE_LIMIT === "off") return false;
  return env.NODE_ENV === "production";
}
