---
name: sync-storage
description: seedbook 저장소·동기화 v2 구현 상세 — store 저장 → hybrid-storage → 레코드 계층(decompose/compose·normalize-envelope), cloud 모드 outbox·push/pull·패치·톰스톤·changeSeq(`reserveChangeSeqs`), 모드 전환·백업, 계정 화면 설정, 계좌·포트폴리오 기록(local 기기·cloud 서버), 도메인을 동기화에 추가하는 단계, 기기 레코드 저장소(`writeRecords`·체크섬·격리·무결성·저장 틀 마이그레이션). store 저장·동기화 엔진·서버 sync·모드 전환·백업·기기 SQLite·계좌·포트폴리오 기록을 고치거나 새 레코드 타입·도메인을 동기화에 더할 때 쓴다 (지켜야 할 규칙은 `packages/domain/AGENTS.md` "동기화 규칙").
---

# 저장소 · 동기화 구현

루트 `AGENTS.md` "Storage & sync" 와 `apps/mobile/AGENTS.md` "기기 저장소" 의 자세한 내용이다. 데이터 모양을 바꿀 때 지킬 규칙("동기화 규칙"·PR 체크리스트)은 `packages/domain/AGENTS.md`, "네이티브 앱 저장소" 규칙은 `apps/mobile/AGENTS.md` 에 있다.

> 경로 앞이 없는 `lib/…`·`features/…`·`components/…` 는 `apps/mobile/src/`, `server/…` 는 `apps/server/src/`, `app/api/…` 는 `apps/server/src/routes/` 아래다 (`apps/mobile/AGENTS.md` "코드 구조").

## Storage & sync (구현)

- **자산은 모드와 상관없이 기기 레코드에 둔다**: 화면 store 저장 → `lib/hybrid-storage.ts` → 레코드 계층(`lib/sync/v2/record-layer.ts`)이 레코드로 나눠(`store-records.ts` decompose/compose) 바뀐 레코드만 패치로 저장한다. 브라우저는 계정 자리의 키 하나(`seedbook.records`), 앱은 SQLite `records`. 저장 전에 화면 값 정리(`lib/sync/normalize-envelope.ts`, 입력 도중의 NaN → 0 등) 를 거친다.
- **cloud 모드**: 실제로 바뀐 필드를 outbox 에 기록하고 엔진(`lib/sync/v2/engine.ts`, `RecordSyncRunner`)이 `POST /api/sync/v2/push` · `GET /api/sync/v2/pull` 로 주고받는다. 서버는 `server/sync/v2/` (`record-repo.ts` 하나가 레코드 11종을 정의로 다룬다). 쓰기는 **패치**(보낸 필드만 바꾸고 안 보낸 필드는 그대로), 같은 필드는 나중 도착이 이긴다, **삭제가 이긴다**(톰스톤 `deletedAt`, 되살리지 않음), 부모를 지우면 하위도 톰스톤. pull 커서는 사용자별 `changeSeq` (`user_sync_state`). 서버가 레코드 테이블에 쓸 때는 반드시 `reserveChangeSeqs` 로 번호를 받는다 (안 받으면 pull 이 놓친다).
- **모드 전환**은 push/pull 로 합친다 (`lib/storage-migration.ts` → `lib/sync/v2/mode-switch.ts`, 같은 항목은 로컬 우선, 식물은 더 자란 쪽, 서버에서 지운 것은 되살리지 않음). cloud→local 은 보내지 못한 변경이 남으면 막는다. **백업**은 기기 레코드 그대로를 `.seedbook` 파일에 담는다 (내용 `lib/sync/v2/backup.ts`, 컨테이너 `@seedbook/domain/backup-file` — gzip·SHA-256·선택 비밀번호 잠금 PBKDF2+AES-GCM). `MIN_BACKUP_SCHEMA` ≤ 파일 버전 ≤ 앱 버전만 불러오고 낮으면 `up` 단계로 올린다. 옛 `.json` 백업은 받지 않는다. 앱은 공유 시트로 내보내고(`lib/native/backup-file-io.ts`), 파일 앱 등에서 `.seedbook` 을 열면 백업 화면이 가져오기를 시작한다 (iOS 원본은 `SceneDelegate.swift` 가 Inbox 로 복사).
- 동기화 v1(`/api/sync/mutations`·`/api/sync/pull`·`/api/storage/[key]`)은 지웠다 — 옛 JS 를 캐시한 클라이언트에 426 으로 답한다 (`server/sync/v1-retired.ts`).
- 계정 화면 설정(정렬·접힘)은 동기화 밖이다 — `/api/me/preferences` (기기에는 `settings` 레코드).
- **계좌·포트폴리오 기록** (덮어쓰지 않고 쌓는다): 서버 `account_value_record`·`portfolio_value_record` (칸 `id`·`userId`·`accountId`/`portfolioId`·`occurredAt`·`totalValue`(그 뒤 총액)·`detail` jsonb), 모양·검사·줄 종류는 `@seedbook/domain/v1/value-record` 한 곳. 줄은 두 종류다.
  - **사용자 행동** — 코드의 닫힌 목록만 (목록 밖은 서버·기기·API 모두 버린다). 계좌: 종목 추가·삭제·수량, 현금 추가·삭제·금액, 계좌 추가·삭제, 포트폴리오 연결·해제. 포트폴리오: 계좌 연결·해제, 리밸런싱 완료, 기준 변경(목표 비중·벗어남 기준, 한 번에 한 줄). 투자원금·이름·색은 기록하지 않는다. `detail` 에 그때 이름(계좌·포트폴리오·종목·현금)과 전→후를 복사해 둔다 — id 는 외래 키가 아니고 계좌를 지워도 줄은 남는다. 줄은 실제로 바뀐 레코드(`ValueChange`)에서 `@seedbook/domain/v1/value-records-from-changes` 가 만든다 — cloud 는 서버가 push 의 `RecordChange` 로 (`server/value-records/record-after-push.ts`, cloud 모드만, 총액은 마지막 종가), local 은 기기가 마지막으로 본 상태(`value-record-baseline`)와 지금 상태의 차이로 (`features/investments/utils/value-record-baseline.ts`, 총액은 화면과 같은 지금 시세). 포트폴리오 줄은 총액 0원이면 남기지 않는다.
  - **자동 반영 (`auto`)** — 계좌·포트폴리오마다 하루 한 줄, id 가 (대상, KST 날짜)로 정해진다(`autoRecordId`). cloud 는 스케줄러의 매일 23:59 작업(`value-records` → `recordDailyValueRecords`, 값이 같아도 한 줄, 다시 돌면 같은 줄을 고친다, 손으로는 `snapshot:values`). local 은 앱을 열 때·다시 볼 때·그동안 시세가 들어올 때 그날 줄을 지금 값으로 고친다 (`components/value-records-runner.tsx`). **앱을 열지 않은 날은 줄이 없다 — 지난 날을 채우지 않는다.**
  - local 기기 저장은 `account-value-records-storage`·`portfolio-value-records-storage`·`value-record-baseline` (`device_kv`, `features/investments/utils/value-records-storage.ts`). cloud 동안은 기준을 지워 그 기간 변경을 기기 줄로 만들지 않는다. 모드 전환 때 `/api/value-records` 로 올리고(local → cloud, 같은 id 는 한 줄 — 기기 우선) 받아 합친다(cloud → local). 동기화 v2 밖이다.
  - 예전 일별 기록·변경 이벤트(서버 표 `investment_account_snapshot`·`portfolio_snapshot`·`account_value_event`, 마이그레이션 0051 에서 지웠다)의 기기 키(`account-snapshot-storage`·`holdings-history-storage`·`portfolio-snapshot-storage`·`portfolio-links-history-storage`·`*-filled-through`·`account-value-event-*`)는 읽지도 지우지도 않는다 (탈퇴 때만 지운다). 옛 API `/api/account-snapshots`·`/api/portfolio-snapshots`·`/api/account-value-events` 는 iOS 1.0.0 을 위해 껍데기(GET 빈 목록, POST 받기만)로 남았다 — 1.0.0 이 지원 빌드에서 빠지면 지운다 (`server/value-records/retired-routes.ts`).

## 도메인을 동기화에 추가하는 방법

- **도메인을 동기화에 추가하는 방법**: ① `packages/domain/src/records/<type>.ts` 에 `defineRecord` 로 정의 (`table`·`parent`·`key`·`fields`·`sortable`) 하고 `records/index.ts` 의 `RECORDS` 에 부모 다음 순서로 넣는다. ② `schema.ts` 에 같은 이름의 컬럼 + 공통 열(`syncColumns()`·`changeSeq`, 하위 레코드는 `childSyncColumns()`, `sortable` 이면 `sortKey`) 을 더하고 `db:generate`. 목록 순서를 사용자가 정할 때만 `sortable` (지금은 포트폴리오뿐) — 아니면 compose 의 `FIELD_ORDER`(같으면 id 순)에 기본 순서를 적는다. 서버 repo 는 정의로 자동으로 다룬다 (`server/sync/v2/record-tables.ts`). ③ 클라이언트 store ↔ 레코드 변환을 `lib/sync/v2/store-records.ts` 의 `STORE_SHAPES`·decompose/compose 에, store 를 `record-sync-stores.ts` 에 등록하고, 저장 전 값 정리를 `normalize-envelope.ts` 에 더한다. store 는 `createHybridStorage(<key>)` 로 저장한다. ④ `SCHEMA_VERSION` 을 올리고 `schema:check`·대조 테스트·재생 테스트를 통과시킨다 (레코드 타입 추가는 확장 — 서버 먼저 배포). ⑤ dev 시드를 정한다: `apps/server/src/dev-scenarios/seed-plan.ts` 에 새 표를 `scenarios` 로 적고, 그 레코드를 담는 시나리오를 `scenarios.ts` 에 더하거나 고친다 (`seed-plan.test.ts`·`dev-scenarios.db.test.ts` 가 확인, `dev-seed` 스킬 "dev 사용자 시나리오").

## 기기 레코드 저장소

- **기기에 쓰는 길은 `writeRecords()` (`record-store.ts`) 하나**: 정의 검증 → 정규 직렬화(`NaN`·`Infinity`·`undefined` 는 예외) → 왕복 확인 → SHA-256 체크섬 → 이력(`records_history`, 레코드당 3개) → 한 트랜잭션. 다른 코드가 `records` 에 직접 쓰면 `record-store.test.ts` 가 실패한다. 검증에 실패한 값은 쓰지 않고 `records_quarantine` 에 남긴다 — 기기 데이터를 지우는 길은 사용자의 삭제(톰스톤)뿐이다.
- **열기·준비(저장 틀 마이그레이션)에 실패하면 다른 저장소로 대신하지 않는다**: `isUnavailable()` 가 true, 읽기·쓰기를 하지 않고 앱은 오류 화면(`components/device-storage-gate.tsx`, 다시 시도는 `reloadApp()`)으로 막힌다. 예전 빌드가 열지 못했을 때 localStorage 에 남긴 레코드 문서(`…seedbook.records`)는 다음 정상 실행 때 그 자리의 레코드에 합치고(기기에 있는 레코드는 기기 값), 원본은 `device_kv` `…seedbook.records.fallback` 에 남기며, 동기화 상태를 복구 모드(`cursor: null`·`recover`)로 돌려 서버에 다시 보낸다.
- 읽기는 체크섬·정의를 확인하고, 실패한 행은 지우지 않고 격리한 뒤 이력의 마지막 정상 값을 쓴다. SQLite 도 `CHECK (json_valid(data))`·체크섬 길이로 막는다. 시작할 때 `PRAGMA quick_check`, 하루 1회·저장 틀 마이그레이션 직전에 `records` 스냅샷(최근 7개)을 남긴다 (`integrity.ts`).
- **레코드 필드가 늘어도 기기 마이그레이션은 없다.** `migrations.ts` 에 새 버전을 더하는 것은 `records`·outbox 같은 저장 틀을 바꿀 때뿐이다 (버전 8 이 옛 서버 모양 자산 표·`user_list_order`·`device_quarantine` 을 지웠다). 예전 계좌 총액 기록 표(`table-envelopes.ts`, 지금은 읽지 않는다)·`device_kv`·저장소 모드(`user_preference.storageMode`)는 그대로 쓴다. 계정 설정 envelope 은 `settings` 레코드다 (`settings-envelope.ts`).
