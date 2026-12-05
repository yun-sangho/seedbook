# apps/mobile — 앱 화면

앱 화면 코드(Vite + React 19 SPA + Capacitor 네이티브 프로젝트)를 고칠 때의 규칙이다. 레포 전체 규칙은 루트 `AGENTS.md`.

- 앱 경로·번들 앱·빌드 값·CSP 상세는 `app-structure` 스킬, store 저장·동기화·기기 SQLite 구현은 `sync-storage` 스킬, 알림은 `notifications` 스킬.
- 데이터 모양(레코드 정의·store 의 레코드 변환·동기화 코드)을 바꾸면 `packages/domain/AGENTS.md` 의 "동기화 규칙" 과 PR 체크리스트를 따른다.

## 코드 구조

- `apps/mobile` — **앱 화면**: Vite + React 19 SPA (`src/`, 별칭 `@mobile/*`, SEED Design, stackflow) + Capacitor 네이티브 프로젝트 (`android/`·`ios/`). 화면 폴더는 `src/app/<구역>/`, 앱 경로는 구역별 최상위 경로(`/home`·`/accounts(/:id)`·`/portfolios(/:id)`·`/rebalancing/...`·`/settings/...`). 새로고침은 `reloadApp()` 으로만.

**Feature organization** (`apps/mobile/src/features/<domain>/`):

- `types/` — interfaces and constants
- `stores/` — Zustand store (one per domain: investments, portfolio, rebalancing)
- `utils/` — calculation logic and helpers (kept out of components for testability)
- `components/` — domain-specific UI

**Cross-feature code** lives in `apps/mobile/src/utils/` (number-format, monthly-summary-utils) and `apps/mobile/src/components/` (shared UI). 아래에서 경로 앞이 없는 `lib/…`·`features/…`·`components/…` 는 `apps/mobile/src/`, `server/…` 는 `apps/server/src/` (예: `server/sync/v2/` = `apps/server/src/sync/v2/`), `app/api/…` 는 `apps/server/src/routes/` 아래다.

**State management**: Zustand. No immer — use object spreads/shallow copies. Keep derived heavy logic in utils or memoized selectors, not in components. 저장은 store 마다 정해진 저장 어댑터를 거친다 (아래 Storage & sync) — 자산 store 는 기기 레코드, 그 밖은 기기 저장소 envelope. 자산 store(투자·포트폴리오·리밸런싱)에는 persist `version`·`migrate` 를 두지 않는다 (모양은 레코드 정의가 정한다).

**Portfolio links**: 한 계좌는 최대 하나의 포트폴리오에만 연결된다 (`features/portfolio/utils/portfolio-links.ts`, 서버 `investment_account.portfolioId`).

- **계좌 평가금액**은 저장하지 않는다 — 늘 보유 종목 × 시세 + 현금으로 계산한다 (`liveAccountValue`, v5 에서 `account.currentValue`·계좌 금액 기록 `accountRecord` 를 지웠다). 계좌·포트폴리오 상세 "기록" 탭·계좌 홈 "월별 내역" 은 계좌·포트폴리오 기록(`sync-storage` 스킬)을 읽는다 (`features/investments/utils/account-value-records.ts`). 식물 시듦의 이탈일은 포트폴리오 기록의 이탈 줄로 계산한다 (`features/portfolio/stores/drift-since-store.ts` — local 은 기기 기록, cloud 는 `/api/value-records?only=drift`). 옛 기기 상태 `portfolio.driftSince` 는 읽기만 한다 (local 에서 한 번 줄로 옮길 때).

## 기기 저장소

**네이티브 앱 저장소**: 기기 데이터는 `lib/device-storage.ts` 를 거친다 (브라우저 localStorage, 앱은 SQLite — 앱에서는 localStorage 를 쓰지 않는다). 직접 `window.localStorage` 를 쓰지 말고 `getDeviceStorage()` / `createDeviceStateStorage()` 를 쓴다. **계정 데이터(자산·동기화 상태·저장소 모드·개인 설정)는 `lib/account-storage.ts` 의 `accountStorage` / `createAccountStateStorage()` 로만** 읽고 쓰고, 그 API 요청은 `accountFetch` 로 보낸다 — 계정별 자리로 나뉘고, 세션이 확인되기 전에는 비어 있다 (첫 계정은 원래 키·테이블, 그 밖의 계정은 `seedbook.account.<userId>.` 접두사).

**기기 레코드 저장소** (`lib/native/device-db/`): 앱 SQLite 의 자산·계정 설정은 레코드 JSON 테이블 `records` 하나에 둔다 (서버는 필드별 컬럼 그대로). 레코드 정의의 원본은 `packages/domain` 이다.

- 기기에 쓰는 길은 `writeRecords()` (`record-store.ts`) 하나다. 쓰기·읽기 검증, 격리, 무결성 검사, 저장 틀 마이그레이션은 `sync-storage` 스킬.

## UI 는 SEED Design 먼저

앱 화면(`apps/mobile/src`)의 UI 는 **SEED Design 컴포넌트·토큰으로 만든다.** 화면 작업을 시작하기 전에 `seed-design` 스킬로 컴포넌트 목록(`https://seed-design.io/react/llms.txt`)과 그 컴포넌트 문서를 확인한다. 설치된 스니펫은 `apps/mobile/src/seed-design/ui/` (없으면 seed-design CLI 로 받는다), 그 밖은 `@seed-design/react`.

- **직접 만들지 않는다**: 버튼(ActionButton·ToggleButton), 리스트 행(List·ListItem — 눌러서 이동하는 행 포함), 배지(Badge), 칩·칩 탭(Chip·ChipTabs), 탭(Tabs·SegmentedControl), 체크박스·라디오·스위치(Checkbox·RadioGroup·Switch), 입력(TextField·SearchInput·Select·SelectBox), 바텀시트·다이얼로그(BottomSheet·AlertDialog), 알림 막대·안내(Snackbar·Callout·PageBanner), 로딩(Skeleton·ProgressCircle), 빈·결과 화면(ResultSection), 메뉴(Menu·SwipeableMenuSheet), 아바타(Avatar).
- **SEED 에 없을 때만** 직접 만든다. 그때는 **PR 본문에 이유**를 적는다 — 어떤 SEED 컴포넌트를 봤고 왜 안 되는지 (예: "Callout 은 누르는 동작이 없어서"). 직접 만들어도 **SEED 토큰만** 쓴다: 색 `bg-bg-*`·`text-fg-*`·`border-stroke-*`·`*-palette-*`, 간격·크기 `x*` (`p-x4`·`gap-x2`·`size-x8`), 글자 `t1`~`t14`(`t4-bold`), 모서리 `rounded-r*`, 그림자 `shadow-s*`. hex·`rgb()`, Tailwind 기본 팔레트(`text-red-600`·`bg-white`), 숫자 간격(`p-4`), 임의값(`mt-[2px]`) 은 쓰지 않는다 (`[var(--seed-…)]`·`[env(safe-area-inset-…)]` 만 된다).
- **예외 범위**(`seed-ignore`)와 **CI 가드**(`seed-ui-guard.test.ts`·기준선 `seed-ui.baseline.json`, biome 요소 규칙)는 `seed-ui` 스킬.

## 문구

- 사용자에게 보이는 문구는 카탈로그 키(`m.<키>`)로 쓴다 — 규칙은 `packages/copy/AGENTS.md`, 절차는 `copy-catalog` 스킬.
- **화면 다시 그리기**: `m.<키>()` 를 그리는 export 컴포넌트는 `useCopyVersion()` (`lib/live-copy.ts`) 을 부른다 — 받은 문구로 바로 바뀐다 (`live-copy-hook.test.ts` 가 확인).

## Key Files

- App entry + dev/build config: `apps/mobile/index.html`, `apps/mobile/src/main.tsx`, `apps/mobile/vite.config.ts`; 운영 웹·서버: `apps/server/src/web.ts`·`server.ts`·`main.ts`, `apps/server/Dockerfile`, 앱 경로 규칙 `packages/domain/src/app-routes.ts`
- Number formatting: `apps/mobile/src/utils/number-format.ts`
- Rebalancing math: `apps/mobile/src/features/portfolio/utils/compute-rebalancing-gap.ts`, `linked-portfolio-status.ts`
- Sync client: `apps/mobile/src/lib/sync/v2/` (record layer, store ↔ records, sync state, engine, mode switch, backup), `apps/mobile/src/lib/sync/record-sync.ts`
- OTA bundles: `apps/mobile/src/lib/native/live-update.ts`, `apps/server/src/app-bundles/`, `packages/domain/src/app-bundle.ts`, `scripts/app-bundle.mjs`
- Store storage + mode switching: `apps/mobile/src/lib/hybrid-storage.ts`, `apps/mobile/src/lib/storage-migration.ts`
