import { type Database, schema } from "@seedbook/database";
import { ANONYMOUS_USER_NAME } from "@seedbook/domain/anonymous-identity";
import {
  nicknameError,
  normalizeNickname,
  profileImageError,
} from "@seedbook/domain/seed-identity/profile";
import { parseProfileImage } from "@seedbook/domain/seed-identity/profile-image";
import type { BetterAuthOptions, BetterAuthPlugin } from "better-auth";
import { APIError } from "better-auth/api";
import type { OAuth2Tokens } from "better-auth/oauth2";
import { kakao } from "better-auth/social-providers";
import { eq } from "drizzle-orm";
import { decodeJwt } from "jose";

/**
 * 로그인에서 신상 정보를 저장하지 않게 하는 better-auth 설정 (`packages/database/src/anonymous-identity.ts`).
 *
 * - 카카오·Apple 에 동의 항목(이름·이메일·사진)을 요청하지 않고 식별 번호만 쓴다.
 * - user 표에 이메일 칸이 없다 (`noStoredEmail`). better-auth 가 로그인 중에 요구하는 `email` 은 고정
 *   값(`UNSTORED_EMAIL`)으로 채우고 저장하지 않는다. 이름은 기본 이름으로 채운다. 이미 가입한 사람은
 *   (provider, 식별 번호) 로 계정을 찾으므로 다시 로그인해도 같은 계정이다.
 * - 재로그인이 이름·사진을 provider 프로필로 덮어쓰지 않는다 (`overrideUserInfoOnSignIn` 기본값 false).
 * - OAuth 토큰과 세션의 접속 IP·User-Agent 를 DB 에 남기지 않는다 (`privacyDatabaseHooks`).
 *   예외: 탈퇴 때 철회할 Apple refresh token 은 따로 둔다 (`lib/apple-tokens.ts`, 개인정보처리방침에 알린다).
 * - 사용자가 바꾸는 이름은 닉네임 규칙을, 사진은 씨앗 아바타 키나 본인 포트폴리오 식물 키만 받는다
 *   (`lib/seed-identity/profile.ts`, `profile-image.ts`).
 * - 로그인 수단 연결은 사용자가 로그인한 채로 직접 할 때만 된다 (`privacyAccountOptions`).
 */

/**
 * better-auth 가 로그인·연결 중에 요구하는 이메일 자리의 값. 저장하지 않고(`noStoredEmail`) 모든 사용자가
 * 같은 값이다. 실제로 메일을 받을 수 없는 도메인이다 (RFC 2606 `.invalid`).
 */
export const UNSTORED_EMAIL = "user@users.seedbook.invalid";

/** 신상 정보 없는 사용자 필드. provider 가 준 이름·이메일·사진은 버린다. */
export function anonymousUserFields() {
  return {
    email: UNSTORED_EMAIL,
    name: ANONYMOUS_USER_NAME,
    image: undefined,
    emailVerified: false,
  };
}

/**
 * user 표에 `email`·`emailVerified` 칸이 없게 하는 better-auth 플러그인.
 *
 * better-auth 는 이 두 칸을 core 스키마에 두고, 소셜 로그인·`linkSocial` 은 provider 가 준 이메일이 없으면
 * 거절한다. 그래서 이메일은 메모리에서만 쓰고(`anonymousUserFields`) 플러그인 스키마로 core 필드 정의를
 * 덮어써 DB 와 오가지 않게 한다.
 * - 쓰기: `transform.input` 이 `undefined` 를 돌려주면 어댑터가 그 칸을 쓰지 않는다 (가입·수정 모두).
 * - 읽기: `transform.output` 이 늘 고정 값을 준다 — `email` 은 `UNSTORED_EMAIL` 이라 세션의 `user.email` 을
 *   부르는 better-auth 코드(`linkSocial` 등)가 그대로 돈다. `emailVerified` 는 `null`(인증 안 됨)이고 API
 *   응답에는 싣지 않는다 (`returned: false`).
 * - 칸 이름: drizzle 어댑터는 스키마에 없는 칸을 쓰거나 조회하면 오류를 내고, 시작할 때 스키마 검사도 한다.
 *   그래서 두 필드의 `fieldName` 을 `id` 로 둔다. 새 가입 때 better-auth 가 이메일로 기존 사용자를 찾는
 *   조회(`findUserByEmail`)는 이메일 모양의 값이 어떤 사용자 id 와도 같지 않아 늘 "없음" 이 된다 — 이메일로
 *   계정을 잇는 일은 없다 (`privacyAccountOptions.disableImplicitLinking`). `id` 칸으로 읽은 값은 어댑터가
 *   문자열로 바꾸므로(`null` 은 그대로) `emailVerified` 는 `false` 가 아니라 `null` 을 준다 — `"false"` 는
 *   참으로 읽힌다.
 * - 이메일/비밀번호 로그인은 쓰지 않는다 (이메일로 사용자를 찾을 수 없다).
 *
 * better-auth 어댑터 내부 동작(`transform`·플러그인 스키마 덮어쓰기)에 기대므로, better-auth 를 올리면
 * `auth-privacy.db.test.ts` 가 가입·재로그인·연결 경로를 확인한다.
 */
export function noStoredEmail() {
  return {
    id: "no-stored-email",
    schema: {
      user: {
        fields: {
          email: {
            type: "string",
            required: false,
            input: false,
            fieldName: "id",
            transform: { input: () => undefined, output: () => UNSTORED_EMAIL },
          },
          emailVerified: {
            type: "boolean",
            required: false,
            input: false,
            returned: false,
            fieldName: "id",
            transform: { input: () => undefined, output: () => null },
          },
        },
      },
    },
  } satisfies BetterAuthPlugin;
}

type IdTokenVerifier = (token: string, nonce?: string) => Promise<boolean>;

/**
 * 카카오 provider 설정.
 *
 * - 웹: 리다이렉트 OAuth (동의 항목 없이 회원번호만, `/v2/user/me`).
 * - 네이티브 앱: 카카오 SDK 가 준 OIDC ID 토큰을 `signIn.social({ idToken })`·`linkSocial({ idToken })`
 *   로 받는다. better-auth 의 카카오 provider 는 ID 토큰 검증을 내장하지 않아 `verifyIdToken`
 *   (`lib/kakao-id-token.ts`) 을 준다 — 없으면 ID 토큰 로그인은 거절된다. 검증한 토큰의 `sub` 이
 *   카카오 회원번호(`/v2/user/me` 의 `id`)와 같아 웹으로 가입한 사람도 같은 계정으로 들어온다.
 *   사용자 정보는 ID 토큰에서만 읽는다 — 요청에 카카오 액세스 토큰이 함께 와도 쓰지 않는다 (검증되지 않은
 *   남의 토큰일 수 있다).
 */
export function kakaoProviderOptions(credentials: {
  clientId: string;
  clientSecret: string;
  verifyIdToken?: IdTokenVerifier;
}) {
  const { verifyIdToken, ...keys } = credentials;
  const options = {
    ...keys,
    // 동의 항목을 하나도 요청하지 않는다 — 카카오 회원번호만 받는다.
    disableDefaultScope: true,
    scope: [] as string[],
    mapProfileToUser: () => anonymousUserFields(),
  };
  const webProvider = kakao(options);
  return {
    ...options,
    ...(verifyIdToken ? { verifyIdToken } : { disableIdTokenSignIn: true }),
    getUserInfo: async (token: OAuth2Tokens) => {
      if (!token.idToken) return webProvider.getUserInfo(token);
      // ID 토큰 경로: better-auth 가 `verifyIdToken` 으로 서명을 확인한 뒤에만 부른다. 이 경로에서
      // better-auth 는 요청 본문의 `idToken.accessToken` 도 함께 넘기는데, 그 토큰은 검증되지 않았다 —
      // 남의 카카오 액세스 토큰이면 `/v2/user/me` 가 남의 회원번호를 준다. 그래서 액세스 토큰은 보지 않고
      // 검증한 ID 토큰의 `sub` 으로만 사용자를 정한다. 웹 OAuth 콜백은 서버가 카카오 토큰 엔드포인트에서
      // 직접 받은 토큰이라, 거기에 ID 토큰이 섞여 와도 `sub` 이 같은 회원번호다.
      // `sub` 은 회원번호 문자열이다. 웹 경로의 `id`(숫자)와 같은 계정 키(`String(id)`)가 되게 숫자로 둔다.
      const { sub } = decodeJwt(token.idToken);
      const id = typeof sub === "string" && /^\d+$/.test(sub) ? Number(sub) : Number.NaN;
      if (!Number.isSafeInteger(id)) return null;
      return { user: anonymousUserFields(), data: { id, kakao_account: {} } };
    },
  };
}

export function appleProviderOptions<T extends object>(credentials: T) {
  return {
    ...credentials,
    // email·name 범위를 요청하지 않는다 — id token 의 sub 만 쓴다.
    disableDefaultScope: true,
    scope: [],
    mapProfileToUser: () => anonymousUserFields(),
  };
}

/**
 * better-auth 계정(로그인 수단) 설정.
 *
 * 이메일은 저장하지 않으므로(`noStoredEmail`) 이메일로 계정을 이을 수 없다. 그래서
 * - 로그인할 때 이메일이 같다고 계정을 묵시적으로 잇지 않는다 (`disableImplicitLinking`). 연결을
 *   해제한 수단으로 다시 로그인하면 새 사용자가 된다.
 * - 로그인한 사용자가 `linkSocial` 로 직접 잇는 것만 허용한다. 이메일을 비교하지 않고
 *   (`allowDifferentEmails`), provider 가 이메일 인증 여부를 주지 않으므로 우리 두 provider 를
 *   믿는다 (`trustedProviders` — 이것이 없으면 `emailVerified: false` 라 연결이 거절된다).
 * - 이미 다른 사용자에 연결된 수단은 better-auth 가 `account_already_linked_to_different_user` 로
 *   거절한다 (계정 병합은 하지 않는다).
 * - 연결해도 provider 프로필로 이름·사진을 덮어쓰지 않는다 (`updateUserInfoOnLink: false`).
 * - 마지막 수단은 해제할 수 없다 (`allowUnlinkingAll` 기본값 false).
 * - 토큰을 쓰지 않으므로 재로그인 때 계정 연결 행을 갱신하지 않는다.
 */
export const privacyAccountOptions = {
  updateAccountOnSignIn: false,
  accountLinking: {
    enabled: true,
    disableImplicitLinking: true,
    allowDifferentEmails: true,
    trustedProviders: ["kakao", "apple"],
    updateUserInfoOnLink: false,
    allowUnlinkingAll: false,
  },
} satisfies BetterAuthOptions["account"];

const NO_OAUTH_TOKENS = {
  accessToken: null,
  refreshToken: null,
  idToken: null,
  accessTokenExpiresAt: null,
  refreshTokenExpiresAt: null,
};

const NO_CLIENT_INFO = { ipAddress: null, userAgent: null };

/**
 * 아바타로 고른 식물이 다른 사용자의 포트폴리오면 true. 서버에 없는 포트폴리오는 받는다 — local 모드
 * 사용자의 포트폴리오는 기기에만 있다. 그런 키는 화면이 그 포트폴리오를 못 찾아 기본값으로 그린다.
 */
async function isForeignPortfolio(db: Database, portfolioId: string, userId: string | undefined) {
  const [row] = await db
    .select({ userId: schema.portfolio.userId })
    .from(schema.portfolio)
    .where(eq(schema.portfolio.id, portfolioId));
  return row !== undefined && row.userId !== userId;
}

/**
 * 프로필 수정(`updateUser`)이 닉네임 규칙을 어기거나 사진 URL·남의 포트폴리오 식물을 넣으면 거절한다.
 * 닉네임은 공백을 정리해 저장한다.
 */
function profileUpdateValidator(db: Database) {
  return async <T extends { name?: unknown; image?: unknown }>(
    data: T,
    context: { context: { session?: { user: { id: string } } | null } } | null
  ) => {
    const next = { ...data };
    if (typeof data.name === "string") {
      if (nicknameError(data.name)) {
        throw new APIError("BAD_REQUEST", { message: "invalid nickname" });
      }
      next.name = normalizeNickname(data.name);
    }
    if (data.image !== undefined) {
      const image = typeof data.image === "string" ? data.image : null;
      if (data.image !== null && (image === null || profileImageError(image))) {
        throw new APIError("BAD_REQUEST", { message: "image must be a seed avatar key" });
      }
      const { plantPortfolioId } = parseProfileImage(image);
      if (
        plantPortfolioId !== null &&
        (await isForeignPortfolio(db, plantPortfolioId, context?.context.session?.user.id))
      ) {
        throw new APIError("BAD_REQUEST", { message: "plant must be your own portfolio" });
      }
    }
    return { data: next };
  };
}

/**
 * 프로필 수정 검사와, 저장 직전에 OAuth 토큰과 세션 접속 정보를 지우는 훅. `db` 는 식물 아바타의
 * 포트폴리오 주인을 확인하는 데 쓴다.
 *
 * 저장 직전에 OAuth 토큰과 세션 접속 정보를 지운다. better-auth 의 IP 추적 자체(`disableIpTracking`)는
 * 끄지 않는다 — 요청 IP 는 로그인 rate limit 에 쓰이고, 저장만 하지 않으면 된다.
 */
export function privacyDatabaseHooks(db: Database) {
  return {
    user: {
      update: { before: profileUpdateValidator(db) },
    },
    account: {
      create: { before: async (data) => ({ data: { ...data, ...NO_OAUTH_TOKENS } }) },
      update: { before: async (data) => ({ data: { ...data, ...NO_OAUTH_TOKENS } }) },
    },
    session: {
      create: { before: async (data) => ({ data: { ...data, ...NO_CLIENT_INFO } }) },
      update: { before: async (data) => ({ data: { ...data, ...NO_CLIENT_INFO } }) },
    },
  } satisfies BetterAuthOptions["databaseHooks"];
}
