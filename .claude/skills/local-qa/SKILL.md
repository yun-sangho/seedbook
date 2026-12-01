---
name: local-qa
description: seedbook 구현 뒤 로컬 QA 를 어떤 환경에서 어떻게 하는지 — ego-lite 로 자기 슬롯 web 포트 열기, 앱 화면은 모바일 뷰포트, 운영 웹·서버 빌드·Dockerfile 변경은 프로덕션 이미지(`docker build … --target production`·`docker run`·`host.docker.internal`), 앱 빌드 설정 변경은 `mobile build`·Seedbook Dev, 슬롯별 로그인, 네이티브 변경만 iOS 시뮬레이터, QA 로 띄운 서버 끄기, QA 못 했을 때 적을 것. 구현을 마치고 QA 할 때마다 쓴다.
---

# 로컬 QA

CLAUDE.md "QA (구현 완료 후 필수)" 의 자세한 내용이다. 슬롯·로그인은 `dev-env` 스킬, 시뮬레이터 조작은 `ios-sim-qa` 스킬.

> 경로 앞이 없는 `lib/…`·`features/…`·`components/…` 는 `apps/mobile/src/`, `server/…` 는 `apps/server/src/`, `app/api/…` 는 `apps/server/src/routes/` 아래다 (`apps/mobile/CLAUDE.md` "코드 구조").

구현이 끝나면 테스트 통과와 별개로 **ego-lite 브라우저(`ego-browser` 스킬)로 로컬 환경에서 직접 QA 한다.** 호스트에서 `pnpm dev` (+ 필요하면 `pnpm db:dev:up` / `pnpm docker:dev`) 로 띄운 자기 슬롯 web 포트(앱 Vite, `pnpm wt:info`, 메인 체크아웃은 `localhost:4001`)에 접속해 바뀐 화면·흐름을 실제로 조작하고 결과를 확인한다. 앱 화면(`apps/mobile`, `/home`·`/accounts/...` 등)을 바꿨다면 모바일 뷰포트로 확인한다. 운영 웹(`apps/server/src/web.ts`·`decideWebRoute`·`public/`)·서버 빌드·Dockerfile 을 바꿨다면 프로덕션 이미지(`docker build -f apps/server/Dockerfile --target production .` 뒤 다른 포트로 `docker run`, 슬롯 DB 는 `host.docker.internal` 로)로도 `curl`·브라우저로 열어 본다. 앱 빌드 설정(`index.html`·`vite.config.ts`)을 바꿨다면 `pnpm --filter @seedbook/mobile build` 와 Seedbook Dev 로 확인한다. 슬롯 1~3 은 카카오 로그인이나 "개발용 빠른 로그인", 슬롯 4~9 는 카카오 로그인이 안 되니 "개발용 빠른 로그인" 으로 들어간다 (CLAUDE.md "워크트리 슬롯" · `dev-env` 스킬 참조). 네이티브 앱 동작(플러그인·로그인 SDK·기기 저장·딥링크·푸시·권한)을 바꿨을 때만 **개발용 앱 Seedbook Dev 를 이 세션 전용 iOS 시뮬레이터에 깔아** 확인한다 (화면만 바꿨으면 브라우저) — 띄우기·조작(`pnpm --filter @seedbook/mobile sim`)·한계는 **`ios-sim-qa` 스킬** (`.claude/skills/ios-sim-qa/SKILL.md`) 을 먼저 로드해 따른다. 시뮬레이터 조작에 computer-use 는 그 방법으로 안 될 때만 쓰고 이유를 PR·보고에 적는다. QA 로 띄운 서버를 끌 때는 `pnpm wt:stop` 이나 포트+cwd 를 확인한 PID 로만 끈다 — 이름 기준 종료(`pkill`·`killall` 등) 금지, 다른 포트의 프로덕션 빌드도 같다. QA 하지 못했다면 (로그인 불가, 데이터 없음 등) 그 사실과 이유를 명시한다.
