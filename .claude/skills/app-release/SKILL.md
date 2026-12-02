---
name: app-release
description: seedbook 네이티브 앱 스토어 릴리스(`release-app.yml` — iOS TestFlight·Android `.aab`, 버전)와 OTA 번들(맥 로컬 `bundle:local` publish·promote·halt·list, 1Password 키, `minNative`, 스토어 릴리스와 OTA 를 가르는 규칙, 서버 먼저, 번들 전환 전 기기 저장소 비우기). 앱을 출시하거나 OTA 번들을 내거나, 변경이 OTA 로 나갈 수 있는지 판단하거나, live-update·app-bundles 코드를 고칠 때 쓴다. 로컬 맥에서 iOS 를 올리는 절차는 `ios-release-local` 스킬.
---

# 앱 릴리스 · OTA 번들

루트 `AGENTS.md` "Deployment" 의 네이티브 앱 릴리스·OTA 번들 항목이다. 서버 배포와 따로, 사람이 정해 낸다.

> 경로 앞이 없는 `lib/…`·`features/…`·`components/…` 는 `apps/mobile/src/`, `server/…` 는 `apps/server/src/`, `app/api/…` 는 `apps/server/src/routes/` 아래다 (`apps/mobile/AGENTS.md` "코드 구조").

- **네이티브 앱 릴리스**는 서버 배포와 따로다: `release-app.yml` (수동 `gh workflow run release-app.yml -f platform=ios` 또는 `mobile-v<version>` 태그, main push 때는 안 돈다) 이 `ci.yml` 통과 → Vite 빌드 → `cap sync` → fastlane (`apps/mobile/fastlane`) 으로 iOS TestFlight 내부 테스트 업로드, Android 서명 `.aab` (Play 업로드는 `ANDROID_PLAY_UPLOAD` 로 꺼 둠). 버전은 `apps/mobile/package.json` `version`, 빌드 번호는 run number + `BUILD_NUMBER_OFFSET` (Variable, 기본 10) — iOS 는 App Store Connect 의 마지막 빌드 번호 + 1 과 비교해 큰 쪽. 서명 방식·Secret 은 `apps/mobile/README.md` "릴리스". 머지 큐는 앱 출시를 확인하지 않는다 — 출시는 사람이 정한다.
- **OTA 번들 (무심사 화면 업데이트)** 도 서버 배포와 따로, 사람이 **맥에서 로컬 명령으로** 낸다 (2026-12 사용자 결정 — GitHub Actions 에는 CI·서버·사이트 배포만): `pnpm --filter @seedbook/mobile bundle:local publish` (→ beta 채널, `--dry-run` 은 올리지 않음) · `promote <id> --rollout <0~100>` (→ production 일부 기기부터) · `halt <id> --reason …` · `list`. main 머지 때 자동 OTA 는 없다. 번들 서명 키·운영자 토큰은 1Password 에서 `op run` 으로 `scripts/app-bundle.mjs` 프로세스 env 로만 넘긴다 (참조 파일 `apps/mobile/ota/*.op.env`, `op://` 참조만 커밋 — 값을 출력·파일로 두지 않는다, `ios-release-local` 스킬의 비밀 값 규칙과 같다). 처음에 1Password 승인(Touch ID)이 뜨니 사용자에게 승인해 달라고 말한다. 앱은 `@capawesome/capacitor-live-update` 로 받고(서명 확인, 다음 실행 때 적용, 정상 부팅을 못 알리면 자동 롤백), 서버는 `/api/app-bundle/*` (`server/app-bundles/`). 키·운영은 `apps/mobile/README.md` "OTA 번들". **OTA 규칙**:
  - **버그 수정·화면 개선은 OTA**, **큰 새 기능(앱의 주 목적이 바뀌는 것)·네이티브 변경(플러그인 추가·업그레이드, `capacitor.config.ts`, `ios/`·`android/`, 권한)은 스토어 릴리스** (`release-app.yml`).
  - 번들은 `minNative ≤ 바이너리 ≤ 번들의 앱 버전` 인 앱에만 간다. 기본 `minNative` 는 `apps/mobile/package.json` `version` — 새 네이티브 기능에 기대는 화면은 그 기능을 담은 바이너리 버전으로 `version` 을 올린 뒤 낸다. `minNative` 를 낮춰 옛 바이너리에 보낼 때는 없는 플러그인 폴백이 있는지 확인한다.
  - `packages/domain/AGENTS.md` "동기화 규칙"(서버 스키마는 확장만, 확장은 **서버 먼저**, 깨는 변경은 `MIN_SCHEMA`)과 API 추가만 원칙은 OTA 번들에도 그대로다 — 번들을 내기 전에 그 번들이 부르는 서버가 운영에 배포돼 있어야 한다. 옛 번들(롤백·승격 전 기기)이 새 서버와 함께 도는 것도 같다.
  - **에이전트는 사용자 승인 없이 운영 OTA 를 내지 않는다**: `publish`(--dry-run 없이)·`promote`·`halt` 는 운영 기기에 닿으니 그 번들·비율을 말하고 승인받은 뒤에만 돌린다. `list`·`publish --dry-run` 은 읽기·로컬이라 확인용으로 돌려도 된다.
  - **publish 전 확인 (빌드 전에, 틀리면 멈춘다 — `apps/mobile/scripts/bundle-local-lib.ts` `publishProblems`)**: 깨끗한 체크아웃(번들의 커밋 sha = HEAD), HEAD 가 `origin/main` 에 들어 있음 (main 에 머지된 커밋에서만 — 워크트리면 `git checkout --detach origin/main`), `package.json` `version`·`--min-native` 가 `major.minor.patch`·`minNative ≤ version`, 서버 먼저(아래). `--dry-run` 은 같은 확인을 경고로만 남기고 빌드·서명·서명 확인까지 한다.
  - **서버 먼저도 확인한다**: `bundle:local publish` 와 `release-app.yml`(upload=true 일 때, plan job)은 빌드 전에 `scripts/check-server-first.mjs` 로 운영 `/api/health` 의 version 이 릴리스할 커밋을 담고 있는지 본다 — 같은 커밋이거나 GitHub compare 가 `identical`·`ahead`(운영이 더 앞)면 통과, 아니면 실패 (판정은 `check-deploy-lib.mjs` `serverFirstVerdict`·`versionIncludes`). 그래서 머지 직후 `deploy-server.yml` 이 끝나기 전에 내면 막힌다 — 배포가 끝난 뒤 다시 돌린다. `bundle:local` 은 넘길 수 없다. `release-app.yml` 은 급할 때(서버가 안 바뀐 커밋인데 운영이 다른 이유로 뒤처짐 등) 입력 `skip_server_check=true` 로 넘기고, 로그·요약에 경고가 남는다. promote·halt·list 는 확인하지 않는다.
  - 번들 전환은 기기 저장소를 비우고(`flushDeviceStorage`) 스냅샷을 남긴 뒤에만 한다 (`lib/native/live-update.ts`). 기기 SQLite 저장 틀은 추가만 — 롤백된 옛 번들이 새 틀을 만난다.
