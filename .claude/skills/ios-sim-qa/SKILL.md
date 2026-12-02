---
name: ios-sim-qa
description: seedbook 의 네이티브 앱 QA — 개발용 앱 Seedbook Dev 를 이 세션 전용 iOS 시뮬레이터에 깔고, computer-use 없이 `pnpm --filter @seedbook/mobile sim` 으로 누르고·입력하고·읽고·스크린샷한다 (앱 WebView, simctl 시스템 동작, AXe 로 네이티브 탭 막대·권한 팝업·로그인 시트·알림 배너). 네이티브 동작(플러그인·로그인 SDK·기기 저장·딥링크·푸시·권한)을 바꿔 시뮬레이터로 확인해야 할 때, 또는 시뮬레이터를 조작해야 할 때 쓴다.
---

# iOS 시뮬레이터 QA (Seedbook Dev)

## 언제 시뮬레이터로 하나

- **네이티브 앱 동작**(플러그인·로그인 SDK·기기 저장·딥링크·푸시·권한)을 바꿨을 때만. 화면만 바꿨으면 브라우저(ego-lite)로 한다 —
  시뮬레이터 하나가 iOS 데몬까지 수 GB 메모리를 쓴다.
- 사용자 아이폰(여러 세션이 덮어쓴다)·Android 에뮬레이터에는 깔지 않는다. 출시 번들 ID(`ing.boogie.seedbook`)로 개발 빌드를
  깔지 않는다 (Keychain·SQLite 를 같이 쓴다).

## 띄우기·끄기

```bash
pnpm dev                                          # 이 체크아웃의 dev 서버 (먼저)
pnpm --filter @seedbook/mobile dev:ios-sim        # 세션 시뮬레이터에 빌드·설치·실행 (창 없음)
pnpm --filter @seedbook/mobile dev:ios-sim:stop   # 끝나면 끈다
```

- 시뮬레이터 이름은 `seedbook-<워크트리 폴더>` (없으면 iPhone SE 로 만든다). 자기 슬롯 dev 서버·슬롯 DB 에 붙는다.
- 시뮬레이터는 맥과 네트워크를 같이 써서 `localhost` 로 붙는다 — dev 서버가 기본으로 이 맥에서만(`127.0.0.1`) 들어도
  그대로 된다. 주소를 여는 것은 실기기(`dev:ios-device`·`dev:android-device`)뿐이다 (`dev-env` 스킬 "듣는 주소").
- 세션 시뮬레이터는 **동시에 2대까지** — 넘으면 켜진 세션을 알려 주며 실패한다 (꼭 필요할 때만 `--force`). 다른 세션의
  시뮬레이터는 끄지도 조작하지도 않는다 (지운 워크트리 것은 `pnpm wt:gc` 가 지운다).
- 사람이 직접 눌러야 할 때만 `dev:ios-sim:show` 로 창을 띄운다.
- 빌드 방식·로그인(카카오·Apple) 설정은 `apps/mobile/README.md` "Seedbook Dev".

## 조작: `sim` (computer-use 쓰지 않는다)

```bash
S="pnpm --filter @seedbook/mobile -s sim"
```

| 무엇                                                         | 명령                                                                                                         |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| 앱 화면 (WebView DOM)                                        | `text [--all]` · `tap <대상>` · `type <대상> <글자>` · `wait <대상> [초]` · `eval <JS 식>`                   |
| 시스템 (simctl)                                              | `screenshot [파일]` · `open <주소\|/앱 경로>` · `push [--kind k --title t --body b …]` · `privacy <grant\|revoke\|reset> <서비스>` · `appearance <light\|dark>` · `launch` · `terminate` |
| 네이티브 (하단 탭 막대·권한 팝업·로그인 시트·알림 배너, AXe) | `ui [--raw]` · `ui-tap <이름> [--type Button] [--wait 초]` · `ui-tap --id <식별자>` · `ui-type <글자>` · `home` |

예:

```bash
$S tap "개발용 빠른 로그인" && $S wait "총 평가금액" 30   # 로그인 → 홈
$S text                                                  # 지금 경로와 화면에 보이는 글자
$S open /settings/notifications && $S text               # 앱 화면을 딥링크(seedbook-dev://…)로 바로 연다
$S ui-tap "내 정보"                                       # 하단 탭 막대는 네이티브라 DOM 에 없다 → ui-tap
$S tap "알림 켜기" && $S ui-tap Allow --type Button      # 시스템 권한 팝업
$S home && $S push --kind notice --title "QA 공지" --body "…" && $S ui-tap "QA 공지"   # 배너를 눌러 알림함으로
$S eval 'window.Capacitor.Plugins.PushNotifications.checkPermissions()'                # Promise 는 기다린다
$S screenshot                                            # apps/mobile/build/sim-qa/screenshots/ 경로를 출력 → Read 로 본다
```

- **대상 고르기**: `tap` 은 화면에 보이고 덮이지 않은 요소만 (스택 아래 화면은 안 고른다). 완전히 같은 글자 → 들어간 글자(누를
  수 있는 요소만) 순. 여럿이면 누르지 않고 후보를 보여 준다 — 전체 글자나 `css=<선택자>`·`text=<글자>` 로 고른다.
- **DOM 에 없는 것**(하단 탭 막대, 시스템 팝업, 알림 배너, 카카오 `ASWebAuthenticationSession`·Apple 로그인 시트)은 `ui` 로 이름을
  보고 `ui-tap` 한다. 시뮬레이터 언어가 영어라 시스템 팝업 버튼은 `Allow`·`Don’t Allow`·`Continue` 다.
- **알림 배너**는 몇 초 뒤 사라진다 — `push` 바로 뒤에 `ui-tap`. 앱이 앞에 있으면 배너가 안 뜰 수 있어 먼저 `home`.
- **앱이 백그라운드**면 WebView JS 가 멈춰 앱 화면 명령이 10초 뒤 실패한다 → `sim launch`.
- 첫 앱 화면 명령이 이 시뮬레이터 소켓에만 붙은 Web Inspector 프록시를 백그라운드에 띄워 두고 다음 명령이 같이 쓴다 (15분
  쉬거나 시뮬레이터가 꺼지면 스스로 내려간다, 바로 끄려면 `sim stop-proxy`). "앱 WebView 를 찾지 못했다" 가 나오면 `screenshot`
  으로 앱이 앞에 있는지 본다.

## 못 하는 것과 대신 할 것

- **앱 안 경로로 바로 가기**: `open /<앱 경로>` 가 Seedbook Dev 의 딥링크 `seedbook-dev://<경로>` 로 연다 (출시 앱은
  `seedbook://`, `apps/mobile/src/lib/app-link.ts`). 앱 화면 경로(`packages/domain/src/app-routes.ts` `isAppPagePath`)만 열리고 — 계정 탈퇴
  화면은 링크로 열지 않는다 — 탭 목록(상위 화면) 위에 쌓인다. 로그인 전·잠금 중에 열면 로그인·잠금 해제 뒤에 간다.
  유니버설 링크(`https://…`)는 없다. 주소를 바꿔 새로고침하지 않는다 (새로고침은 `reloadApp()` 으로만 — local 모드
  데이터가 사라질 수 있다).
- **알림 권한**: simctl `privacy` 로 못 준다 — 앱이 묻게 해 `ui-tap Allow`. 다시 묻게 하려면 앱을 지우고 다시 설치
  (`xcrun simctl uninstall seedbook-<워크트리> ing.boogie.seedbook.dev` 뒤
  `xcrun simctl install … apps/mobile/build/dev-sim-derived-data/Build/Products/Dev-iphonesimulator/App.app`).
- **회전**: 명령이 없다 (simctl 에 없고 AXe `rotate` 는 실기기 전용). 앱은 세로 전용이다.

**computer-use 는 위 방법으로 정말 안 될 때만** 쓴다 (예: 회전). 쓰면 왜 `sim` 으로 안 됐는지를 PR·보고에 적는다.

## 필요한 도구

`ios_webkit_debug_proxy` (`brew install ios-webkit-debug-proxy`), AXe (`brew install cameroncooke/axe/axe`) — 둘 다 이 맥에
깔려 있다. 없으면 `sim` 이 설치 명령을 알려 준다. brew 설치는 사용자 허락 뒤에만 한다.

## 보고

QA 한 흐름과 스크린샷 경로를 PR 의 QA 절에 적는다. 못 한 것(로그인 키 없음, 시뮬레이터 대수 초과 등)은 그 이유와 함께 적는다.
