---
name: ios-release-local
description: 맥에서 iOS 앱(씨드북)을 1Password 의 키로 서명해 archive·export 하거나 TestFlight 에 올릴 때 사용한다. iOS 스토어 릴리스는 이것뿐이다 (GitHub Actions 로는 앱을 빌드하지 않는다 — 2026-12). "TestFlight 올려", "iOS 릴리스 빌드", "서명된 ipa 만들어" 같은 요청. Android `.aab` 는 `app-release` 스킬.
---

# iOS 로컬 릴리스 (1Password)

`pnpm --filter @seedbook/mobile release:ios-local [--no-upload]` 하나로 한다 — `apps/mobile/scripts/release-local.ts` 가
op·1Password 항목을 확인하고, 빌드 전 확인(깨끗한 체크아웃·HEAD 가 `origin/main` 에 있음·서버 먼저 `scripts/check-server-first.mjs`
— 올릴 때는 틀리면 멈추고 `--no-upload` 면 경고만, 급할 때 `--skip-server-check` 로 서버 먼저만 경고로)을 한 뒤
`op run --env-file=fastlane/release.op.env -- bundle exec fastlane ios beta_local` 을 부른다. 자세한 동작·키
교체는 `apps/mobile/README.md` "맥에서 바로 TestFlight 에 올리기", lane 은 `apps/mobile/fastlane/Fastfile` `beta_local`.

## 순서

1. **올릴지 먼저 묻는다.** 업로드하면 TestFlight 빌드 번호가 하나 늘고 내부 테스트 그룹에 배포된다. 사용자가 올리라고 하지
   않았으면 `--no-upload` (서명된 `.ipa` 를 `apps/mobile/build/export-export/` 에 만들고 멈춘다).
2. **깨끗한 체크아웃**에서 돌린다 — 커밋 안 한 변경이 있으면 lane 이 멈춘다 (번들의 `SEEDBOOK_APP_BUILD` = HEAD sha). 올릴
   때는 최신 `main` 이어야 한다 (`git status`, `git log origin/main -1`). 메인 체크아웃 파일은 고치지 않는다.
3. 준비 확인: `op --version`, `bundle check` (apps/mobile, 없으면 `bundle install`), `gh auth status` (앱 빌드 값을 GitHub
   Variables 에서 읽는다), `xcodebuild -version` (2027-04 부터 Xcode 27 이상이어야 올릴 수 있다).
4. 실행 (오래 걸린다 — 백그라운드로, 로그는 파일로):
   ```bash
   cd apps/mobile && pnpm release:ios-local --no-upload > "$TMPDIR/release-local.log" 2>&1
   ```
   처음에 1Password 승인(Touch ID)이 뜬다 — **사용자에게 승인해 달라고 말한다.** 승인하지 않으면 `authorization timeout` 으로
   멈춘다. 진행은 `빌드 번호`·`ARCHIVE SUCCEEDED`·`EXPORT SUCCEEDED`·`[!]`·`fastlane finished` 줄로 본다 (`error: nil` 이 든
   Swift 경고 줄은 오류가 아니다).
5. 확인 (`--no-upload` 일 때): `.ipa` 를 임시 폴더에 풀어 `codesign -dvv` 의 `Authority=Apple Distribution`, entitlements 의
   `com.apple.developer.applesignin`·`aps-environment` production, Info.plist `CFBundleVersion` 을 본다. 끝나면
   `security list-keychains` 에 `seedbook` 키체인이 없고 `git status` 가 깨끗해야 한다 (lane 이 임시 키·키체인·프로젝트 파일을
   되돌린다).
6. 빌드하는 동안은 `project.pbxproj`·`ios/App/App/public` 등이 잠깐 바뀐다. 그 워크트리의 PR 이 머지 큐에 있으면 큐가
   "uncommitted changes" 로 반려하니, 빌드가 끝나 `git status` 가 깨끗해진 뒤 `hwt mq add` 를 (다시) 한다.

## 비밀 값 규칙

- 비밀 값은 `op run` 이 띄운 프로세스 env 에만 있다. `op read`·`op item get --reveal` 로 값을 출력하거나, 파일·쉘 명령에
  넣지 않는다. 레포에는 `op://` 참조(`fastlane/release.op.env`)만 커밋한다.
- 항목을 확인할 때는 이름·필드 이름만 본다 (`op item get <id> --format json` 을 값 없이 거르기).
- 1Password 항목 (금고 "부기클럽"): "Apple · Seedbook · App Store Connect API 키 (fastlane)" (App Manager 키),
  "Apple · Seedbook · 배포 인증서 (Apple Distribution .p12)" (만료 2027-12-01, README "iOS 서명". GitHub Secret `IOS_DIST_CERT_*` 사본은 더 쓰지 않는다).

## 실패할 때

- `op` 없음·금고를 못 엶: 스크립트가 할 일을 알리고 멈춘다 — 설치(`brew install 1password-cli`), 1Password 앱 잠금 해제,
  설정 → 개발자 → "1Password CLI 와 연동" 은 사용자가 한다.
- `Cloud signing permission error`: 배포 인증서 env 가 빠져 자동 서명으로 export 했다 — App Manager 키는 클라우드 배포
  인증서를 못 쓴다. 참조 파일의 `IOS_DIST_CERT_*` 를 확인한다.
- 인증서 만료·폐기: 새 Apple Distribution 인증서를 만들어 위 항목을 바꾸는 것은 팀 계정에 남는 변경이라 **사용자 허락을
  받고** 한다 (팀 배포 인증서 수에 한도가 있다). macOS `security import` 는 OpenSSL 3 기본 `.p12` (SHA-256 MAC) 를 못 읽으니
  `.p12` 는 `/usr/bin/openssl pkcs12 -export` (LibreSSL) 이나 키체인 내보내기로 만든다.
- 빌드 번호 조회 실패: lane 이 짐작하지 않고 멈춘다 — API 키 항목·네트워크를 확인한다.
