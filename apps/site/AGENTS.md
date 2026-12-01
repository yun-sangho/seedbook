# apps/site — 소개 사이트

소개 사이트 코드를 고칠 때의 규칙이다. 레포 전체 규칙은 루트 `AGENTS.md`, 빌드·prerender·약관 로딩 상세는 `app-structure` 스킬.

- `apps/site` — **소개 사이트** (Vite + React, 빌드 때 미리 그림): 소개(`/`)·이용약관(`/terms`)·개인정보처리방침(`/privacy`). 앱 코드를 `@mobile/*` 로 가져다 쓴다.
- 앱 코드(정원·SEED UI)를 `@mobile/*` 로 가져다 쓰지만, 사이트 자체 레이아웃·그림은 SEED 규칙 예외다 (`seed-ui` 스킬). 사이트 문구는 비유를 쓰지 않는다 (`packages/copy/AGENTS.md`·`copy-catalog` 스킬 "문구 규칙").
