# @seedbook/mobile — 앱 화면 (Vite SPA) + 네이티브 앱 셸 (Capacitor)

이 패키지에는 두 가지가 있다.

1. **앱 화면** — Vite + React SPA (`src/`, `index.html`, `vite.config.ts`).
   - 개발: 루트 `pnpm dev` 가 이 Vite dev 서버(슬롯 web 포트)와 서버(apps/server Hono, API 포트)·소개 사이트를 함께
     띄운다. Vite 가 앱 경로(`/home`·`/accounts/...` 등)는 SPA 로, 소개·약관은 사이트로, 그 밖(`/api`·아이콘)은 서버로 넘긴다.
   - 운영 웹은 앱 화면을 주지 않는다 (2026-12 모바일 웹 종료): 브라우저가 앱 경로를 열면 소개 페이지(`/`)로
     간다 (`apps/server/src/web.ts`, `src/lib/device.ts` `decideWebRoute`). 앱 화면은 아래 네이티브 앱으로만 쓴다.
   - 테스트: `pnpm --filter @seedbook/mobile test`.
2. **네이티브 앱** — iOS·Android 앱은 위 앱 화면의 빌드(`dist/`)를 **바이너리에 담아** 앱 origin
   (iOS `capacitor://localhost`, Android `https://localhost`) 에서 띄우고, API 는 운영 서버
   (`https://seedbook.boogie.ing`, CORS·bearer 토큰) 를 부른다 (`src/lib/native/bundled-app.ts`).
   - 화면을 고치면 **앱을 다시 내거나 OTA 번들을 내야** 앱에 반영된다 (웹 배포는 화면을 바꾸지 않는다). 앱 버전은
     `package.json` `version` = iOS `MARKETING_VERSION` = Android `versionName` (`src/lib/app-version.test.ts`).
   - 서버에 닿지 않아도 화면은 뜨고, 마지막으로 확인한 로그인으로 기기 데이터를 연다 (`src/lib/offline-session.ts`).
     서버가 세션이 없다고 답할 때만 로그인 화면으로 간다.
   - 옛 앱이 더는 동작할 수 없으면 서버 `apps/server/src/lib/app-config.ts` 의 `minSupportedVersion` 을 올린다 —
     그보다 낮은 앱은 업데이트 화면으로 막힌다 (`src/components/update-gate.tsx`).
   - 카카오·Apple 로그인은 네이티브 SDK 로만 한다 (웹 OAuth 는 서버 주소로 돌아와 번들을 떠난다).
     플러그인이 없는 수단(Android 의 Apple, 카카오 키 없는 빌드)은 로그인 화면에 안 보인다.

```
src/                         앱 화면 (main.tsx 시작점, app/_stack 화면 스택, features·components·lib)
index.html · vite.config.ts  앱 HTML(메타·CSP)·dev 서버(프록시)·빌드 설정
capacitor.config.ts          webDir(dist), UA 표시(SeedbookApp), dev live-reload 주소
ios/  android/               네이티브 프로젝트 (커밋 대상)
```

앱 아이콘·스플래시는 웹 아이콘과 같은 원본(`apps/server/brand/mark.svg`)에서 루트 `pnpm brand:icons`
(`scripts/generate-brand-icons.mjs`)로 만든다. 직접 고치지 말고 원본을 바꾼 뒤 다시 실행한다.

앱 화면과 셸이 맞물리는 곳: `src/lib/device.ts` 의 `NATIVE_APP_UA_MARKER` 가 `appendUserAgent` 와 같아야
한다. 앱은 이 표시로 기기 저장소(SQLite)·알림 같은 네이티브 동작을 고른다.

## 처음 한 번: 개발 도구

- **iOS**: Xcode 설치 후 시뮬레이터 구성요소와 iOS 플랫폼을 받는다.

  ```bash
  sudo xcodebuild -runFirstLaunch
  xcodebuild -downloadPlatform iOS
  ```

  Swift Package Manager 를 쓰므로 CocoaPods 는 필요 없다.
- **Android**: Android Studio 설치 → SDK Manager 에서 최신 SDK·Build-Tools. JDK 는 Android Studio
  내장(JBR)을 쓴다.

## 실행

```bash
pnpm --filter @seedbook/mobile sync        # vite build (dist) + 네이티브 프로젝트에 번들·설정 반영
pnpm --filter @seedbook/mobile open:ios    # Xcode 로 열어 시뮬레이터/기기 실행
pnpm --filter @seedbook/mobile open:android
```

## Seedbook Dev (개발용 앱, 앱 QA 는 이것으로)

출시 앱과 **나란히 설치되는** 개발용 앱이다. 운영이 아니라 이 체크아웃의 dev 서버(슬롯 web 포트, 슬롯 DB)에 붙어 실제
데이터와 완전히 나뉜다. **네이티브 동작(플러그인·로그인 SDK·기기 저장·딥링크) QA 는 세션마다 전용 iOS 시뮬레이터에 Seedbook
Dev 를 깔아서 한다** — 여러 세션이 한 아이폰에 번갈아 깔면 서로 덮어쓴다. 화면만 바꿨다면 시뮬레이터 대신 브라우저로 본다
(시뮬레이터 하나가 iOS 데몬까지 수 GB 메모리를 쓴다). Android 에뮬레이터는 띄우지 않는다.

```bash
pnpm dev                                            # 이 체크아웃의 dev 서버 (먼저)
pnpm --filter @seedbook/mobile dev:ios-sim          # 이 세션 전용 시뮬레이터(창 없음)에 빌드·설치·실행 (QA 는 이것으로)
xcrun simctl io seedbook-<워크트리 폴더> screenshot shot.png   # 창 없이 화면 확인
pnpm --filter @seedbook/mobile dev:ios-sim:show     # 사람이 직접 눌러야 할 때만 DeviceHub(옛 Xcode 는 Simulator) 창에 띄운다 (dev:ios-sim --window 도 같다)
pnpm --filter @seedbook/mobile dev:ios-sim:stop     # QA 가 끝나면 시뮬레이터를 끈다
pnpm --filter @seedbook/mobile dev:ios-device       # 연결된 아이폰 (같은 Wi-Fi, 기기에서만 볼 것이 있을 때)
pnpm --filter @seedbook/mobile dev:android-device   # adb 로 연결된 Android 기기 (dev 빌드 타입)
```

루트 `scripts/dev-app.mjs` 가 슬롯 web 포트(`pnpm wt:info`)와 주소(시뮬레이터는 맥과 네트워크를 같이 써서 `localhost`,
기기는 맥 LAN IP(en0))를 정해 dev 서버가 응답하는지 보고, `vite build --mode development` (`SEEDBOOK_API_BASE_URL` = 그 주소,
"개발용 빠른 로그인" 이 보인다) → `cap sync` (`SEEDBOOK_DEV_APP=1`, OTA `beta` 채널 + 로컬 공개 키) → fastlane lane 을 돌린다.

- 시뮬레이터 (`ios dev_sim`): 이름 `seedbook-<워크트리 폴더>` 하나를 세션이 쓴다 — 없으면 가장 새 런타임의 작은 기종
  (iPhone SE, 없으면 가장 작은 기본 iPhone)으로 만들고 **창 없이** 켠 뒤(`simctl boot`) `-configuration Dev` 로 빌드해
  `simctl install/launch` 한다. 화면은 `xcrun simctl io <이름> screenshot` 으로 본다. 로컬 서명이라 Apple 계정이 필요 없다.
- 세션 시뮬레이터(`seedbook-*`)는 **동시에 2대까지** 켠다. 이미 2대면 어느 세션 것이 켜져 있는지 알려 주고 실패한다 —
  그 세션이 끌 때까지 기다리거나 꼭 필요하면 `--force`. 다른 세션의 시뮬레이터는 끄지 않는다.
- 지운 워크트리의 시뮬레이터는 `pnpm wt:gc` (머지 큐 정리 때 돈다) 가 지운다. 메인 체크아웃(`seedbook-seedbook`)·살아 있는
  워크트리 것은 그대로 둔다.
- 아이폰 (`ios dev`): xcodebuild `-destination id=<아이폰>` 개발 서명 + `devicectl install`. 기기·팀 ID 는 자동으로 찾고
  `SEEDBOOK_IOS_DEVICE`·`APPLE_TEAM_ID`·`SEEDBOOK_DEV_HOST` 로 바꿀 수 있다. 처음에는 "로컬 네트워크" 권한을 허용한다.
- dev 서버는 기본으로 이 맥에서만(`127.0.0.1`) 듣는다 — 시뮬레이터는 그대로 붙는다. 맥 LAN IP 로 붙는 기기
  (`dev:ios-device`·`dev:android-device`, 기기용 `dev:ota-publish`)는 `pnpm wt:stop` 뒤
  `SEEDBOOK_DEV_LISTEN_HOST=0.0.0.0 pnpm dev` 로 모든 주소를 열고 띄운 dev 서버에 붙는다. 다 보면 `pnpm wt:stop` → `pnpm dev`.

출시 빌드용 번들로 되돌릴 때는 env 없이 `pnpm sync` 한다.

### 시뮬레이터 조작 (computer-use 없이)

세션 시뮬레이터의 Seedbook Dev 는 `pnpm --filter @seedbook/mobile sim <명령>` (루트 `scripts/sim-qa.mjs`) 으로 누르고, 입력하고,
읽는다 — 앱 화면(WebView)은 Web Inspector, 시스템 동작은 `xcrun simctl`, 네이티브 탭 막대·권한 팝업·로그인 시트·알림 배너는
접근성 CLI [AXe](https://github.com/cameroncooke/AXe). 명령·고르는 규칙·못 하는 것(회전, 앱 안 경로 딥링크, 알림 권한 grant)은
`.claude/skills/ios-sim-qa/SKILL.md` 에 있다 (`pnpm --filter @seedbook/mobile -s sim` 만 치면 명령 목록이 나온다).

|             | 출시 앱                | Seedbook Dev                                                                                   |
| ----------- | ---------------------- | ---------------------------------------------------------------------------------------------- |
| 번들 ID     | `ing.boogie.seedbook`  | `ing.boogie.seedbook.dev` (Android `applicationIdSuffix ".dev"`)                               |
| 구성        | iOS Debug·Release      | iOS `Dev` 빌드 구성 (`Info-Dev.plist`, `AppIconDev`), Android `dev` 빌드 타입 (`src/dev`)      |
| 이름·아이콘 | Seedbook               | Seedbook Dev, 아이콘에 DEV (`pnpm brand:icons` 가 같이 만든다)                                 |
| API 서버    | 운영                   | 맥 dev 서버 (http) — ATS `NSAllowsLocalNetworking`·Android cleartext·mixed content 는 Dev 에만 |
| 서명        | 배포 (fastlane `beta`) | 시뮬레이터 로컬 서명, 기기는 개발 서명 (iOS 자동 서명, Android 디버그 키)                      |

`src/lib/native/dev-app-config.test.ts` 가 Dev 의 예외가 출시 구성에 새지 않고 `Info-Dev.plist` 가 `Info.plist` 와
이름·Dev 블록 말고는 같은지 확인한다 — `Info.plist` 를 고치면 `Info-Dev.plist` 도 같이 고친다.

dev 서버의 Vite 는 CORS 를 서버(`apps/server/src/lib/cors.ts`)에 맡긴다 (`vite.config.ts` `server.cors: false`) — Vite 기본 CORS 는 앱 origin
(`capacitor://localhost`) 의 preflight 를 막는다.

로그인:

- **개발용 빠른 로그인**: 바로 된다 (`/api/auth/dev-login` 의 `set-auth-token`).
- **카카오**: 로컬 `.env.local` 에 `KAKAO_NATIVE_APP_KEY` (스크립트가 빌드에도 넣는다) + 카카오 콘솔 플랫폼에 iOS 번들
  `ing.boogie.seedbook.dev`, Android 패키지 `ing.boogie.seedbook.dev` 와 디버그 키 해시
  (`keytool -exportcert -alias androiddebugkey -keystore ~/.android/debug.keystore -storepass android | openssl sha1 -binary | openssl base64`).
  출시 앱과 같은 카카오 URL 스킴(`kakao<키>`)을 쓰므로 둘 다 깔린 iOS 에서 "카카오톡으로 로그인" 은 다른 앱으로 돌아올 수
  있다 — 카카오 계정(ID/비밀번호) 로그인으로 확인한다.
- **Apple**: 로컬 `.env.local` 에 `APPLE_*` 네 값. 개발 서버는 Dev 번들 ID 토큰도 받는다 (`apps/server/src/lib/apple-auth.ts`).
  App ID 는 처음 빌드 때 Xcode 자동 서명이 만든다 (Sign in with Apple entitlement 포함).

### Seedbook Dev 의 OTA (로컬 beta 채널)

Dev 앱은 OTA 기본 채널이 `beta` 이고, 번들을 **이 체크아웃의 dev 서버**(`/api/app-bundle`, 슬롯 DB)에서 받는다. 그래서
운영 키가 아니라 **로컬 키 짝**으로 서명·확인한다:

| 키                                     | 어디에                                 | 누가 쓰나                                                                |
| -------------------------------------- | -------------------------------------- | ------------------------------------------------------------------------ |
| 로컬 서명 개인 키 `signing.pem`        | `~/.seedbook/ota-dev/` (레포 밖, 0600) | `dev:ota-publish` 가 번들을 서명                                         |
| 로컬 공개 키 `public.pem`              | 같은 폴더                              | Dev 앱 빌드에 들어간다 (`SEEDBOOK_OTA_PUBLIC_KEY`)                       |
| 로컬 운영자 토큰 `admin-token`         | 같은 폴더 (0600)                       | `pnpm dev` 가 서버에 `APP_BUNDLE_ADMIN_TOKEN` 으로 넣는다                |
| 운영 서명 키 / `APP_BUNDLE_PUBLIC_KEY` | 1Password·GitHub Variable              | `bundle:local`(op run 프로세스 env 만)·출시 앱만. **파일로 두지 않는다** |

- 키 폴더는 `dev:ios-sim`·`dev:ios-device`·`dev:android-device`·`dev:ota-publish` 가 처음 돌 때 만들고, 모든 체크아웃이
  같이 쓴다 (`SEEDBOOK_OTA_DEV_DIR` 로 바꿀 수 있다). 지우면 다시 만들고, 그 전에 깐 Dev 앱은 새 키의 번들을 받지 못하니
  다시 깐다.
- `pnpm dev` (`scripts/worktree.mjs env web`) 는 토큰 파일이 있으면 dev 서버의 운영자 API 를 켠다. 키 폴더를 만들기 전에
  띄운 dev 서버는 `pnpm wt:stop` → `pnpm dev` 로 다시 띄운다.
- 운영 번들(운영 키 서명)은 Dev 앱이, 로컬 번들(로컬 키 서명)은 출시 앱이 받지 못한다 — 서버가 다르고 키도 다르다.

로컬에 번들을 올려 Dev 앱이 받는지 보기:

```bash
pnpm dev                                            # 토큰이 들어간 dev 서버
pnpm --filter @seedbook/mobile dev:ios-sim          # Dev 앱 (beta 채널 + 로컬 공개 키)
# 화면을 고친 뒤
pnpm --filter @seedbook/mobile dev:ota-publish      # vite 개발 빌드 → 로컬 키로 서명 → dev 서버 beta 에 올린다
```

Dev 앱을 백그라운드로 보냈다가 다시 열면 번들을 받고, **다음 실행 때** 새 번들로 뜬다 (설정 > 정보의 "버전" 줄에 번들 id).
번들은 앱 주소를 빌드에 담으므로 기본은 시뮬레이터용 `localhost` 다 — 아이폰·Android 기기에 보낼 번들은
`SEEDBOOK_DEV_HOST=<맥 LAN IP> pnpm --filter @seedbook/mobile dev:ota-publish`. 올린 번들 목록·승격·내리기는
`APP_BUNDLE_ADMIN_TOKEN="$(cat ~/.seedbook/ota-dev/admin-token)" node scripts/app-bundle.mjs list --server http://localhost:<web 포트>`.

화면만 빨리 고칠 때는 아래 live-reload 도 쓸 수 있다.

화면을 다시 빌드하지 않고 고치려면 live-reload 로 로컬 앱 dev 서버를 띄운다 — 기기에서 본 호스트 주소를 쓴다 (4001 은 메인 체크아웃의 앱 dev 서버(Vite). 워크트리는
`pnpm wt:info` 의 web 포트):

```bash
CAP_SERVER_URL=http://localhost:4001 pnpm mobile:sync   # iOS 시뮬레이터
adb reverse tcp:4001 tcp:4001 && \
  CAP_SERVER_URL=http://localhost:4001 pnpm mobile:sync # Android 에뮬레이터·USB 기기
CAP_SERVER_URL=http://<맥 LAN IP>:4001 pnpm mobile:sync # 같은 Wi-Fi 의 실기기 (dev 서버는 SEEDBOOK_DEV_LISTEN_HOST=0.0.0.0 pnpm dev)
```

`localhost` 가 아닌 http 주소(`10.0.2.2`, LAN IP)는 보안 컨텍스트가 아니라 `crypto.randomUUID` 가
없어 계좌 추가 같은 쓰기가 실패한다. Android 는 `adb reverse` 로 localhost 를 쓰는 게 좋다.

앱 dev 서버(Vite)는 기본으로 이 맥에서만(`127.0.0.1`) 듣고, `SEEDBOOK_DEV_LISTEN_HOST=0.0.0.0` 일 때만 모든 주소를 연다
(`vite.config.ts` `server.host`). `/api` 는 서버(apps/server)로 넘긴다.

Android 빌드는 **JDK 21** 이 필요하다 (Capacitor 8 / Gradle 8.14 는 JDK 25 에서 돌지 않는다):

```bash
brew install openjdk@21
JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home ./gradlew assembleDebug  # android/ 에서
```

Android Studio 에서는 Settings → Build Tools → Gradle → Gradle JDK 를 21 로 고른다.

`capacitor.config.json` 은 sync 때 만들어져 커밋되지 않는다 — 번들로 돌아가려면 env 없이 다시
`sync` 한다. 개발 로그인(`/api/auth/dev-login`)은 dev 서버에서만 동작한다.

## 기기 저장소

앱은 WebView localStorage 를 쓰지 않는다 (OS 가 저장 공간이 부족할 때 지울 수 있다). 모든 기기 데이터는
**SQLite** (`@capacitor-community/sqlite`, DB 이름 `seedbook`) 에 둔다. 웹 쪽 진입점은
`apps/mobile/src/lib/device-storage.ts`.

- 자산 데이터(local 모드 데이터, cloud 모드 캐시)는 **서버 Postgres 와 같은 테이블·컬럼**
  (`investment_account`, `stock_holding`, `cash_item`, `investment_record`, `portfolio`,
  `portfolio_allocation`, `rebalancing`, `user_preference`) 에 저장한다. 기기에는
  한 사람의 데이터만 있어 `userId`·`version`·`deletedAt` 은 없다. 행 변환은 서버와 같은 함수
  (`packages/domain/src/v1/<domain>-record.ts`) 를 쓴다 — `lib/native/device-db/table-envelopes.ts`.
- 서버에 없는 기기 상태(시세 캐시, 동기화 대기열, 앱 잠금, 화면 설정)는 `device_kv`. 저장소 모드는
  서버처럼 `user_preference.storageMode`.
- 스키마는 `lib/native/device-db/migrations.ts` 의 버전 목록으로 올린다. **서버 스키마가 바뀌면
  새 버전을 추가**한다 — `migrations.test.ts` 가 서버 테이블과 컬럼이 같은지 검사한다.
- 이전 앱 빌드가 localStorage 에 남긴 값은 첫 실행 때 SQLite 로 옮기고 localStorage 를 비운다.
  플러그인이 없는 빌드에서는 localStorage 로 돌아간다.

Android 에뮬레이터에서 확인:

```bash
adb exec-out run-as ing.boogie.seedbook cat databases/seedbookSQLite.db > app.db
sqlite3 app.db "select id, accountName, portfolioId from investment_account;"
```

## 하단 탭바

앱은 네이티브 탭바(iOS `UITabBar`, Android `BottomNavigationView`), 브라우저·PWA·플러그인이 없는 구버전
앱은 웹 탭바(SEED Bottom Navigation)를 쓴다. 항목·선택·표시는 웹이 정하고 네이티브는 그대로 그린다.

- 플러그인 `SeedbookTabBar`: `packages/native-plugins` (`cap sync` 가 등록한다)
- 브리지: `apps/mobile/src/lib/native/tab-bar.ts` / 화면: `apps/mobile/src/components/mobile/app-tab-bar.tsx`
- 네이티브 탭바는 WebView 위에 있어 웹 시트·다이얼로그가 열리면 내린다. SEED 가 아닌 전체 화면
  (앱 잠금)은 `data-covers-tab-bar` 를 단다.
- 아이콘(`TabIcon`)을 더하면 브리지 타입, 웹 `ICONS`, iOS `symbol`, Android `iconRes` + drawable 을 같이
  고친다. 모르는 아이콘을 받은 구버전 앱은 기본 아이콘을 그린다.

## 상태바·배경 (라이트/다크)

앱은 시스템 테마를 따른다 (앱 안 테마 설정은 없다). 상태바 글자색과 WebView 배경은 네이티브가 정하고 웹은
관여하지 않는다 — 바꾸면 **앱을 다시 배포**해야 한다.

- iOS: `SceneDelegate.swift` 의 `MainViewController`. 배경은 `AppBackground.colorset`.
- Android: `MainActivity.java`. 배경은 `values/`·`values-night/app_background.xml`. 켜진 채 테마가 바뀌면 상태바
  글자색을 다시 맞춘다 (Capacitor SystemBars 8.6.0 이 시작 때 테마로 굳힌다).
- `capacitor.config.ts` 에 고정 `backgroundColor` 를 넣지 않는다.

## Android 시스템 뒤로가기

`@capacitor/app` 의 `backButton` 을 웹이 받는다 (`apps/mobile/src/lib/native/system-back.ts`): 열린 시트·다이얼로그
닫기 → 스택 한 화면 뒤로 → 루트(탭 화면·로그인 화면)에서는 앱 내리기. 앱 잠금 중에는 앱만 내린다.
약관·카카오 로그인처럼 다른 문서로 넘어가면 WebView 뒤로가기로 동작한다. 플러그인이 없는 구버전 앱에서는
웹이 아무것도 하지 않는다 (뒤로가기 = 앱 내리기).

## 확인이 필요한 것 (실기기)

- **로그인 복귀 체크리스트** (iOS·Android 각각, 카카오톡 설치/미설치):
  - [ ] 카카오 계정(ID/비밀번호) 로그인 → 앱 안에서 홈이 열리고 앱을 다시 켜도 로그인 상태
  - [ ] "카카오톡으로 로그인" → 카카오톡에서 동의 → **앱으로** 돌아오는지(시스템 브라우저가 아닌지), 세션이 남는지
  - [ ] 카카오톡에서 취소하거나 그냥 앱으로 돌아왔을 때 로그인 버튼을 다시 누를 수 있는지
  - [ ] 카카오 로그인 화면에서 뒤로가기(Android 시스템 뒤로, iOS 는 빠져나올 방법) → 로그인 화면
  - [ ] 상세 URL 에서 로그인이 풀렸을 때 로그인 뒤 같은 화면으로 돌아오는지
  - [ ] 로그인 직후 Android 뒤로가기가 카카오 화면으로 되돌아가지 않고 앱을 내리는지
  - [ ] 로그아웃 → 다른 계정 로그인 때 이전 계정의 탭·상세 화면이 남지 않는지
- **Apple 로그인**: 서버에 APPLE_* env 를 넣으면 로그인 화면에 버튼이 나온다 (`.env.example`).

## 릴리스 (TestFlight · Play)

`.github/workflows/release-app.yml` 이 fastlane(`fastlane/Fastfile`, `Gemfile`)으로 빌드·서명·업로드한다. main push 때는
돌지 않는다 (앱 화면 빌드·테스트는 `ci.yml`). macOS 러너는 비싸서 아래 두 경우에만 돈다.

- **수동**: Actions → Release app → Run workflow (`platform`: ios / android / both, `upload` 를 끄면 iOS 는 서명 없이
  빌드만). `gh workflow run release-app.yml -f platform=ios`
- **태그**: `apps/mobile/package.json` 의 `version` 을 올려 머지한 뒤 그 커밋에 `mobile-v<version>` 태그를 push 한다
  (`git tag mobile-v1.0.0 && git push origin mobile-v1.0.0`). 태그와 버전이 다르면 실패한다. 태그는 iOS·Android 둘 다.

순서: `ci.yml` 전체 통과 → `vite build`(번들에 커밋 sha, `SEEDBOOK_APP_BUILD`) → `cap sync <플랫폼>` → fastlane.

**버전**: marketing version = `package.json` `version` 하나. 프로젝트 파일의 `1.0`/`1` 은 로컬 개발용 기본값이라 고치지
않는다.

**빌드 번호** (iOS `CFBundleVersion`, Android `versionCode`) — 손으로 올린 빌드와 겹치지 않게 두 겹으로 정한다:

- **바닥값** = run number + Variable `BUILD_NUMBER_OFFSET` (없으면 10). `plan` 이 정해 run 요약에 남기고 iOS·Android 가 같이
  쓴다. 2026-12-01 러너를 못 받아 맥에서 1.0.0 (3) 을 올렸기 때문에 오프셋을 둔다 (run 1 → 빌드 1, run 2 취소). 워크플로
  파일 이름을 바꾸면 run number 가 1 부터 다시 시작하니 바꾸지 않는다 (바꿔야 하면 오프셋을 그만큼 올린다).
- **iOS 업로드** (`ios beta`·`ios beta_local`) 는 App Store Connect API 로 이 앱의 마지막 업로드(처리 중·실패 포함, 모든
  버전) 빌드 번호를 읽어 `max(바닥값, 마지막 + 1)` 을 쓴다 (fastlane `latest_testflight_build_number`). 그래서 맥에서 몇 번을
  올렸든 다음 CI 업로드가 그 위로 간다. 조회가 실패하면 짐작하지 않고 멈춘다. 실제 번호는 ios job 요약에 남는다.
- **Android** 는 아직 Play 업로드가 없어(손으로 올린 것도 없다) 바닥값 그대로다. Play 업로드를 켜면 같은 방식(Play 의 마지막
  `versionCode` + 1 과 큰 쪽)을 더한다.

**iOS 서명** — match 를 쓰지 않는다 (인증서용 git 레포·스토리지가 없다):

- 배포 인증서: Apple Distribution 인증서 하나를 `.p12` 로 Secret 에 둔다. 매 실행 같은 인증서를 임시 키체인에 넣어
  인증서가 늘지 않는다. 원본은 1Password 항목 "Apple · Seedbook · 배포 인증서 (Apple Distribution .p12)" (로컬 릴리스와 같은
  인증서 — 아래 "맥에서 바로 TestFlight 에 올리기") 이고 Secret 은 그 사본이다. 만료(1년)되면 새로 만들어 1Password 항목과
  Secret 을 같이 바꾼다.
- 프로필: App Store Connect API 키로 매 실행 받는다 (`get_provisioning_profile`, 유효한 것이 있으면 재사용, 레포에 두지 않음).
- 쓰지 않은 방식: 자동 서명 archive 는 새 러너마다 Apple Development 인증서를 새로 만들어 한도에 걸린다. ad-hoc archive +
  클라우드 관리 인증서 export 는 Xcode 27 SDK 가 SPM 타깃의 ad-hoc 서명을 거부하고, 서명 없는 archive 는 entitlements
  (Sign in with Apple)가 빠진다.

| 이름                                                                                  | 종류            | 용도                                                                         |
| ------------------------------------------------------------------------------------- | --------------- | ---------------------------------------------------------------------------- |
| `APP_STORE_CONNECT_API_KEY_BASE64` · `_KEY_ID` · `_ISSUER_ID`                         | Secret          | 프로필 발급, TestFlight 업로드. 키 역할은 App Manager 이상 (프로필을 만든다) |
| `IOS_DIST_CERT_P12_BASE64` · `IOS_DIST_CERT_PASSWORD`                                 | Secret          | Apple Distribution 인증서 (`.p12` base64, 내보낼 때 정한 암호)               |
| `APPLE_TEAM_ID`, `KAKAO_NATIVE_APP_KEY`                                               | Variable        | 팀, 카카오 SDK 로그인 (없으면 웹 OAuth 빌드)                                 |
| `ANDROID_UPLOAD_KEYSTORE_BASE64` · `_STORE_PASSWORD` · `_KEY_ALIAS` · `_KEY_PASSWORD` | Secret          | Android 업로드 키. 없으면 서명하지 않은 `.aab`                               |
| `PLAY_SERVICE_ACCOUNT_JSON` + Variable `ANDROID_PLAY_UPLOAD=true`                     | Secret·Variable | Play 내부 테스트 업로드 (Play 계정이 생기면)                                 |

배포 인증서 만들기·교체 (맥에서): Xcode → Settings → Accounts → 팀 → Manage Certificates → `+` → Apple Distribution. 키체인
접근 → 내 인증서 → "Apple Distribution: …" (개인 키 포함) 을 `.p12` 로 내보내고(암호 지정), base64 와 암호를 1Password 항목에
넣은 뒤 그 항목에서 Secret 을 채운다 (값을 화면·파일에 남기지 않는다):

```bash
cd apps/mobile && op run --env-file=fastlane/release.op.env -- ruby -ropen3 -e '
%w[IOS_DIST_CERT_P12_BASE64 IOS_DIST_CERT_PASSWORD].each { |n| Open3.capture2e("gh", "secret", "set", n, stdin_data: ENV.fetch(n)) }'
```

App Store Connect 에는 앱(`ing.boogie.seedbook`)이 만들어져 있어야 하고, 내부 테스트 그룹은 "자동 배포" 를 켜 둔다 (워크플로는
빌드 처리를 기다리지 않는다). 암호화는 HTTPS 만 써서 `ITSAppUsesNonExemptEncryption = NO` (Info.plist) 로 수출 규정 질문을
건너뛴다.

**Android 업로드 키** 만들기 (한 번, 잃어버리면 Play 에 재설정 요청이 필요하니 비밀번호 관리자에 같이 보관):

```bash
keytool -genkeypair -v -keystore upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
base64 -i upload.jks | gh secret set ANDROID_UPLOAD_KEYSTORE_BASE64
gh secret set ANDROID_UPLOAD_STORE_PASSWORD; gh secret set ANDROID_UPLOAD_KEY_ALIAS; gh secret set ANDROID_UPLOAD_KEY_PASSWORD
```

카카오 SDK 로그인을 쓰려면 업로드 키(와 Play App Signing 키)의 키 해시를 카카오 개발자 콘솔에 등록한다
(`keytool -exportcert -alias upload -keystore upload.jks | openssl sha1 -binary | openssl base64`).

**로컬에서** (Ruby 3.4+, `brew install ruby`): `apps/mobile` 에서 `bundle install` 뒤 `pnpm build && pnpm sync:ios` →
`bundle exec fastlane ios build` (서명 없이 Release archive, Apple 계정 불필요). Android 는 `pnpm sync:android` →
`JAVA_HOME=<JDK 21> ANDROID_HOME=~/Library/Android/sdk bundle exec fastlane android build`. 결과는 `build/` (gitignore).

**맥에서 바로 TestFlight 에 올리기** (GitHub macOS 러너를 못 받을 때만 — 보통은 워크플로). App Store Connect API 키와
배포 인증서는 1Password 에서 읽는다 — 1Password CLI(`brew install 1password-cli`)를 깔고 1Password 앱 → 설정 → 개발자 → "1Password CLI 와
연동" 을 켠다 (실행할 때 Touch ID 로 승인). Xcode 에 Apple 계정을 로그인할 필요는 없다.

```bash
cd apps/mobile && bundle install
pnpm release:ios-local --no-upload   # 서명된 .ipa 까지만 (build/export-export/) — 먼저 이것으로 확인
pnpm release:ios-local               # TestFlight 에 올린다 (빌드 번호가 하나 는다)
```

에이전트는 레포 스킬 `ios-release-local` (`.claude/skills/ios-release-local/SKILL.md`) 의 순서를 따른다.

- **키**: `fastlane/release.op.env` 에 1Password 참조(`op://<금고 ID>/<항목 ID>/<필드>`)만 둔다 — 금고 "부기클럽" 의
  - "Apple · Seedbook · App Store Connect API 키 (fastlane)": Key ID·Issuer ID·`.p8` 첨부. GitHub Secret `APP_STORE_CONNECT_*` 와
    같은 키 (App Manager).
  - "Apple · Seedbook · 배포 인증서 (Apple Distribution .p12)": `.p12` base64·암호 (op run 은 텍스트만 넘긴다). 2026-12-01 에
    API 키로 만든 인증서 (만료 2027-12-01). CI Secret `IOS_DIST_CERT_*` 도 같은 인증서다 (위 "iOS 서명").

  `scripts/release-ios-local.ts` 가 op 가 있는지, 그 금고를 열 수 있는지 먼저 보고(없거나 잠겨 있으면 할 일을 알리고
  멈춘다) `op run --env-file=fastlane/release.op.env -- bundle exec fastlane ios beta_local` 를 부른다. 값은 그 프로세스의 env 로만
  넘어가고 op run 이 출력에 나온 값을 가린다. `.p8`·`.p12` 는 xcodebuild·키체인이 파일만 받아서 실행 동안만 사용자 임시 폴더
  (0700)의 0600 파일로 두고 끝나면(실패해도) 지운다. 키를 바꾸면 1Password 항목과 이 파일의 참조를 같이 고친다.
- **서명**: `beta` (CI) 와 같다 — 배포 인증서를 임시 폴더의 키체인에 넣고(끝나면 지운다), App Store 프로필은 API 키로 받고
  (`get_provisioning_profile`), App 타깃만 수동 서명으로 archive·export 한다 (프로젝트 파일은 끝나면 되돌린다). Xcode 에 Apple
  계정을 로그인할 필요가 없다. 배포 인증서 없이 API 키만으로 Xcode 자동 서명을 하면 archive 는 되지만 export 가 "Cloud signing
  permission error" 로 실패한다 — 클라우드 관리 배포 인증서는 Admin 권한이 필요하다.
- **인증서 만료·교체**: 위 "배포 인증서 만들기·교체" — 1Password 항목과 CI Secret 을 같이 바꾼다. 팀의 배포 인증서 수에는
  한도가 있으니 쓰지 않는 것은 developer.apple.com 에서 지운다.
- **1Password 없이** (예전 방식): `bundle exec fastlane ios beta_local` 을 바로 부르면 (`IOS_DIST_CERT_*` 가 없으니) Xcode 에
  로그인한 팀 Apple 계정으로 자동 서명·업로드한다. 이때는 `ASC_KEY_ID=… ASC_ISSUER_ID=… ASC_KEY_PATH=<.p8>` 를 주거나 `SEEDBOOK_BUILD_NUMBER=<TestFlight 마지막
  빌드 번호 + 1>` 을 직접 준다. 올리지 않으려면 `upload:false`.

`fastlane ios beta_local` 이 CI 와 같은 값으로 빌드한다: `SEEDBOOK_APP_BUILD` = HEAD sha (커밋 안 한 변경이 있으면 멈춘다 —
main 을 받은 깨끗한 체크아웃에서 돌린다), `SEEDBOOK_API_BASE_URL`·`KAKAO_NATIVE_APP_KEY`·`SEEDBOOK_OTA_PUBLIC_KEY`·`APPLE_TEAM_ID`
는 GitHub Variables(`BETTER_AUTH_URL`·`KAKAO_NATIVE_APP_KEY`·`APP_BUNDLE_PUBLIC_KEY`·`APPLE_TEAM_ID`)를 `gh variable get` 으로
읽는다 (env 에 있으면 그 값). API 키가 있으면 빌드 번호를 `beta` 와 같은 규칙(App Store Connect 마지막 업로드 + 1)으로 정한다.
그 뒤 `pnpm sync:ios` → LiveUpdate 공개 키 확인 → `xcodebuild archive` → `xcodebuild -exportArchive` (`method`
app-store-connect, `destination` upload — `--no-upload`·`upload:false` 면 export, `manageAppVersionAndBuildNumber` false).
결과는 `build/` 에 남는다. 올린 번호는 다음 CI 업로드가 App Store Connect 에서 읽어 넘기니 따로 적어 둘 필요는 없다.

- **Xcode 27 이상** 으로 올린다: App Store Connect 경고 90725 — 2027-04 부터 iOS 27 SDK(Xcode 27+)로 빌드한 것만 받는다.
  `beta`·`beta_local`(올릴 때) 은 `xcodebuild -version` 이 27 미만이면 경고하고, 2027-04-01 부터는 실패한다 (`check_xcode_for_upload`).
  Xcode 가 여러 개면 `DEVELOPER_DIR=/Applications/Xcode-27.app/Contents/Developer pnpm release:ios-local`.

## OTA 번들 (무심사 화면 업데이트)

`@capawesome/capacitor-live-update` (MIT, 무료, Capawesome Cloud 없이 우리 서버에서 받는다). 앱은 시작·복귀 때
`GET /api/app-bundle/latest?native=<바이너리 버전>&channel=<beta|production>` 를 묻고, 받을 번들이 있으면 내려받아
체크섬·RSA 서명(앱에 내장한 공개 키)을 확인한 뒤 **다음 실행 때** 그 번들로 뜬다 (`src/lib/native/live-update.ts`).
새 번들이 15초 안에 `ready()` 를 못 부르면 내장 번들로 자동 롤백한다. 결과(적용·롤백·검증 실패)를 서버에 보고하고, 실패가
쌓이면(3대 이상이면서 20% 이상) 서버가 그 번들을 내린다. 번들은 DB(`app_bundle*`)에 두고 서버가 준다
(`apps/server/src/app-bundles/`).

- **채널**: 올린 번들은 `beta` (Dev 앱·내부 테스터), 승격하면 `production` (승격 때 정한 비율의 기기부터). 바이너리의
  기본 채널은 빌드 env `SEEDBOOK_OTA_CHANNEL` (기본 production, Dev 앱 빌드는 `beta`). 설정 > 정보의 "버전" 줄을
  7번 연달아 누르면 그 기기만 beta ↔ production 이 바뀐다.
- **네이티브 호환**: 번들은 `minNative ≤ 바이너리 버전 ≤ 번들의 앱 버전` 인 앱에만 간다. 기본 `minNative` 는
  `package.json` `version` — 네이티브 플러그인·설정이 바뀐 화면은 OTA 로 내지 않는다 (스토어 릴리스).
- **권한·생체인증 흐름은 JS 가 정한다 (네이티브는 플러그인만)**: 알림을 묻는 시점(`features/notifications/utils/notification-asks.ts`)·
  푸시 등록(`lib/native/notifications.ts`)·조용한 알림(provisional)·알림 설정 열기(`lib/native/notification-settings.ts`)·생체 인증
  문구와 금고 접근 제어(`lib/native/biometric.ts`)·앱 잠금 시간(`lib/native/app-lock.ts` `APP_LOCK_GRACE_MS`)·생체 인증 제안 시점
  (`lib/native/biometric-login.ts`)·앱 전환기 가리기(`lib/native/privacy-screen.ts`)는 모두 앱 코드라 OTA 로 바꾼다. 네이티브
  (`AppDelegate`·`MainActivity`·`capacitor.config.ts`)는 앱 시작 때 권한을 묻거나 푸시를 등록하지 않는다 — 그런 코드를 더하지
  않는다. 바이너리에 고정된 것은 Info.plist 의 `NSFaceIDUsageDescription` 문구, `aps-environment`, Android 권한 선언,
  포그라운드 푸시 표시(`PushNotifications.presentationOptions`)뿐이다.
- **운영** — 맥에서 로컬 명령으로만 낸다 (GitHub Actions 워크플로 없음, main 머지 때 자동 OTA 없음).
  `scripts/bundle-local.ts` 가 1Password 에서 `op run` 으로 키를 읽어 `scripts/app-bundle.mjs` 프로세스 env 로만 넘긴다
  (참조 파일 `ota/signing.op.env`·`ota/admin.op.env` — `op://` 참조만 커밋). 처음에 1Password 승인(Touch ID)이 뜬다.

```bash
pnpm --filter @seedbook/mobile bundle:local publish --dry-run            # 확인 → 빌드 → 서명·서명 확인까지 (올리지 않음)
pnpm --filter @seedbook/mobile bundle:local publish [--min-native 1.0.0] # 확인 → 빌드 → 서명 → beta 채널에 올림
pnpm --filter @seedbook/mobile bundle:local list                         # 번들·기기 보고 (읽기만)
pnpm --filter @seedbook/mobile bundle:local promote <id> --rollout 20    # production 20% (나중에 100 으로 다시)
pnpm --filter @seedbook/mobile bundle:local halt <id> --reason "…"
```

- **publish 전 확인 (빌드 전에, 하나라도 틀리면 멈춘다)**: 커밋 안 한 변경 없음(번들 안 커밋 sha = HEAD), HEAD 가
  `origin/main` 에 들어 있음(그래서 `git checkout --detach origin/main` 처럼 main 커밋에서 낸다), `package.json` `version`·
  `--min-native` 가 `major.minor.patch` 이고 `minNative ≤ version`, 운영 서버가 이 커밋을 담고 있음(`scripts/check-server-first.mjs`
  — 서버 먼저, 넘길 수 없다). `--dry-run` 은 같은 확인을 하되 실패를 경고로만 남기고 계속한다.
- 번들 빌드 값은 출시 빌드와 같다: `SEEDBOOK_APP_BUILD` = HEAD sha, API 주소는 GitHub Variable `BETTER_AUTH_URL`(`gh variable get`,
  env `SEEDBOOK_API_BASE_URL` 이 있으면 그 값), 앱 공개 키는 Variable `APP_BUNDLE_PUBLIC_KEY` — `gh auth status` 가 필요하다.
  번들 id 는 커밋 앞 12자 + 올린 시각(초).
- 1Password 항목 (금고 "부기클럽"): "Seedbook · OTA 번들 서명 키 (APP_BUNDLE_SIGNING_KEY)" (문서, 파일 `seedbook-ota-signing.pem`),
  "seedbook-ota-admin-token" (API 자격 증명, 필드 `credential` — Secret `APP_BUNDLE_ADMIN_TOKEN` 과 같은 값). 값을 출력하지 않는다.

**키 만들기 (한 번, 사용자)** — 개인 키는 1Password 에만, 레포·로그에 남기지 않는다. 공개 키는 앱 바이너리에 들어가므로
**첫 스토어 빌드 전에** 만든다 (`release-app.yml` 은 공개 키가 없으면 업로드 빌드를 막는다). 키를 바꾸면 옛 바이너리는
새 키로 서명한 번들을 받지 못한다.

```bash
umask 077
openssl genrsa -out ~/seedbook-ota-signing.pem 2048        # 2048비트여야 한다 (iOS 플러그인)
openssl rsa -in ~/seedbook-ota-signing.pem -pubout | gh variable set APP_BUNDLE_PUBLIC_KEY
openssl rand -hex 32 | gh secret set APP_BUNDLE_ADMIN_TOKEN   # 운영자 API 토큰 (웹 배포가 서버에 넣는다) — 같은 값을 1Password 에도
# 개인 키 파일·토큰은 1Password 항목(위 "운영")에 넣은 뒤 지운다
```

`APP_BUNDLE_ADMIN_TOKEN` 은 다음 서버 배포(`deploy-server.yml`) 때 서버에 들어간다. 그 전에는 운영자 API 가 404 다.

**로컬 확인**: Seedbook Dev 와 로컬 키 짝으로 한다 — 위 "Seedbook Dev 의 OTA (로컬 beta 채널)". 운영 서명 키는
`bundle:local` 의 `op run` 밖으로 꺼내지 않는다 (파일·쉘 변수에 두지 않는다).

## 스토어 제출 체크리스트

|           | App Store                                                                    | Google Play                                                                       |
| --------- | ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| 계정      | Apple Developer Program (연 $99). 사업자(부기클럽) 명의면 D-U-N-S 번호 필요  | Play Console ($25). 신규 개인 계정은 테스터 12명 × 14일 비공개 테스트 후 프로덕션 |
| 앱 ID     | `ing.boogie.seedbook` (App ID 에 Sign in with Apple 체크)                    | 같은 applicationId                                                                |
| 서명      | 위 "릴리스" — 배포 인증서 Secret + API 키 프로필                             | 업로드 키 생성 → Play App Signing                                                 |
| 개인정보  | App Privacy 라벨, 개인정보처리방침 URL `https://seedbook.boogie.ing/privacy` | 데이터 보안 양식, 같은 URL, 계정 삭제 URL/설명                                    |
| 심사 메모 | 송금·거래 기능 없는 자산 기록 도구, 테스트 계정, 앱 전용 기능(4.2) 설명      | 금융 기능 신고서: 해당 없음(기록 도구)                                            |
| 계정 삭제 | 앱 안 하단 탭 "내 정보" → 탈퇴하기                                           | 동일 + 웹 URL                                                                     |
