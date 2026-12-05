/**
 * 아직 사용자 기기에 남아 있어 서버가 계속 받아 줘야 하는 스토어 출시 빌드 (네이티브 바이너리 + 내장 JS 번들).
 *
 * OTA 번들이 halt·롤백되거나 ready 전에 죽으면 기기는 **내장 번들**(`commit` 의 앱 코드)로 돌아온다. 그래서
 * 바이너리가 남아 있는 동안 서버·OTA 는 그 내장 번들을 기준으로 호환을 지킨다. 이 목록을 기준으로 막는 것:
 *
 * - 동기화 `MIN_SCHEMA` 는 모든 지원 빌드의 `schemaVersion` 이하 (`apps/server/test/app-compat`).
 * - `/api/app-config` `minSupportedVersion` 은 모든 지원 빌드의 `version` 이하 (같은 곳).
 * - 동기화 밖 API 는 지원 빌드가 보내는 요청·읽는 응답을 그대로 받아 준다 (`apps/server/test/app-compat/build-<버전>`).
 * - 지원 빌드가 받을 수 있는 OTA 번들(`minNative ≤ version ≤ 번들 버전`)은 그 빌드가 읽지 못하는 기기 행을 쓰지
 *   않는다 — `MIN_SCHEMA` 가 그 빌드의 `schemaVersion` 이하이고, 그 사이 확장이 옛 앱이 읽는 것뿐이다
 *   (`apps/mobile/scripts/bundle-local-lib.ts` `publishProblems`).
 *
 * 빌드를 출시하면 여기에 더한다. 목록에서 빼는 것은 그 빌드를 업데이트 화면으로 막는 것(`minSupportedVersion` 을
 * 올리는 것)과 같은 결정이다 — `storeUpdateButton: false` 인 빌드는 업데이트 화면에 스토어로 가는 버튼이 없어,
 * 막으면 사용자가 빠져나갈 길이 없다. 버튼을 넣은 OTA 가 그 바이너리 사용자 대부분에게 퍼지기 전에는 빼지 않는다.
 *
 * 이 파일은 import 가 없어야 한다 — `bundle-local.ts` 가 tsx 없이 node 로 바로 읽는다.
 */
export interface SupportedBuild {
  platform: "ios" | "android";
  /** 바이너리(= 내장 번들) 앱 버전 `major.minor.patch` (`apps/mobile/package.json` `version`). */
  version: string;
  /** 스토어 빌드 번호. */
  build: number;
  /** 내장 번들을 만든 커밋. 이 커밋의 `apps/mobile/src` 가 호환 기준이다. */
  commit: string;
  /** 내장 번들의 동기화 `SCHEMA_VERSION`. */
  schemaVersion: number;
  /** 업데이트 화면에 스토어로 가는 버튼이 있는지 (`apps/mobile/src/lib/app-update.ts` `APP_STORE_URLS`). */
  storeUpdateButton: boolean;
}

export const SUPPORTED_BUILDS: readonly SupportedBuild[] = [
  {
    platform: "ios",
    version: "1.0.0",
    build: 6,
    commit: "7382b2ad",
    schemaVersion: 9,
    storeUpdateButton: false,
  },
  {
    platform: "ios",
    version: "1.0.0",
    build: 7,
    commit: "d307c2af",
    schemaVersion: 9,
    storeUpdateButton: true,
  },
];
