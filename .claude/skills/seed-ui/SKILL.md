---
name: seed-ui
description: seedbook 앱 화면 UI 의 SEED Design 예외와 CI 가드 상세 — SEED 규칙 예외 범위(3D 정원·SEED 스니펫·브랜드 토큰·개발용 FAB·소개 사이트, `seed-ignore` 주석), `seed-ui-guard.test.ts` 가 찾는 것·기준선 `seed-ui.baseline.json` 줄이기(`seed-ui:baseline`, `--allow-new`), biome 이 바로 막는 요소. 화면을 만들거나 고치다 SEED 에 없는 것을 직접 만들 때, 색·간격을 쓸 때, seed-ui 가드나 biome 의 요소 규칙이 실패할 때 쓴다 (컴포넌트 문서는 `seed-design` 스킬).
---

# SEED UI 예외 · 가드

`apps/mobile/AGENTS.md` "UI 는 SEED Design 먼저" 의 예외 범위와 CI 가드다. 직접 만들지 않는 목록과 "SEED 에 없을 때만" 규칙은 그 파일에 있다.

> 경로 앞이 없는 `lib/…`·`features/…`·`components/…` 는 `apps/mobile/src/`, `server/…` 는 `apps/server/src/`, `app/api/…` 는 `apps/server/src/routes/` 아래다 (`apps/mobile/AGENTS.md` "코드 구조").

- **예외 범위**: 3D 정원(`features/garden/plant-3d/` — three.js 재질 색), SEED 스니펫(`seed-design/`), SEED 브랜드 토큰 값(`seed-brand.css`), 개발용 FAB(`components/dev-tools/`), 소개 사이트(`apps/site/src` — 앱 코드를 가져다 쓰는 것 밖의 자체 레이아웃·그림). 그 밖에서 꼭 필요한 것(카카오·애플 로그인 버튼처럼 공급자 가이드 색, 식물 그림 색, 사용자가 고른 계좌 색 데이터, 숨긴 파일 선택 `<input type="file">`)은 그 줄이나 윗줄에 `// seed-ignore: <이유>` (JSX 안은 `{/* seed-ignore: <이유> */}`).
- **가드 (CI)**: `apps/mobile/scripts/seed-ui-guard.test.ts` 가 원시 상호작용 요소(`<button>`·`<input>` …), 손으로 단 상호작용 역할(`role="button"`·`"tab"`·`"dialog"` …), `onClick` 을 단 비상호작용 요소, SEED 토큰이 아닌 색·간격을 파일별 **찾은 것 목록**으로 모아 기준선 `apps/mobile/seed-ui.baseline.json` 과 비교한다 (줄 번호는 보지 않는다). 기준선에 없는 것이 생기면 실패. SEED 로 옮겨 없어지면 `pnpm --filter @seedbook/mobile seed-ui:baseline` 으로 기준선을 줄인다 (새 것을 넣는 `--allow-new` 는 PR 에 이유를 적을 때만). `<select>`·`<textarea>`·`<dialog>`·`<details>`·`<progress>` 와 `<div onClick>` 은 biome (`noRestrictedElements`·`noStaticElementInteractions`·`noNoninteractiveElementInteractions`, biome.json overrides) 이 바로 막는다.
