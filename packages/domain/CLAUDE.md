# packages/domain — 서버·앱 공용 순수 TS

레코드 정의·버전·공용 계산을 고칠 때의 규칙이다. 레포 전체 규칙은 루트 `CLAUDE.md`.

## 동기화 규칙

루트 `CLAUDE.md` "동기화 규칙" 의 나머지다. 레코드 모양의 원본은 `packages/domain/src/records/*.ts` 의 정의 하나이고, 서버 스키마는 확장만 한다.

- **변경 분류** (`packages/domain/src/compat.ts` 가 기계로 가른다):
  - **확장** (옛 앱을 막지 않음): 필드 추가 (생성 `default` 또는 nullable), 레코드 타입 추가, `open` enum 에 값 추가, 검증 완화, 기존 값을 `normalize` 로 고칠 수 있는 정리.
  - **깨는 변경**: 필드·레코드 타입 **제거**, **이름 변경**, **의미·단위·타입 변경**, **검증 강화** (옛 앱이 만들 수 있는 값을 거부하게 됨), 레코드 **분리·합치기**, `open` 이 아닌 enum 에 값 추가. 이름·의미를 바꾸고 싶으면 먼저 새 필드를 확장으로 더해 쓰고, 옛 필드 정리는 다음 깨는 변경에 모은다.
- **깨는 변경은 `MIN_SCHEMA` 를 같은 PR 에서 올리고 `up` 단계를 적는다** (`packages/domain/src/version.ts`). `up` 은 기기 레코드·outbox, 백업 불러오기(`lib/sync/v2/backup.ts` `BACKUP_STEPS`), 서버 backfill(`db:backfill:*`) 이 같은 함수를 쓴다 — 단계는 지우지 않는다 (오래된 기기·옛 백업이 여러 버전을 건너뛴다). `MIN_SCHEMA` 아래 앱은 push/pull 이 426 으로 멈추고 편집은 기기에 쌓인다. 서버보다 높은 앱은 409 로 기다린다.
- **버전 스냅샷**: 정의가 바뀌면(확장 포함) `SCHEMA_VERSION` 을 올린다. 출시(배포)한 버전의 정의는 `pnpm --filter @seedbook/domain schema:snapshot` 으로 `packages/domain/schema-snapshots/v<N>.json` 에 남기고 **고치거나 지우지 않는다** (첫 스냅샷 `v1` 은 동기화 v2-5 에서 커밋). `pnpm schema:check` (CI 필수) 가 지금 정의를 스냅샷과 비교한다 — 정의가 바뀌었는데 `SCHEMA_VERSION` 이 그대로거나, 깨는 변경인데 `MIN_SCHEMA` 를 안 올렸거나, 확장 조건(기본값 없는 필수 필드 등)을 어기면 실패한다.
- **옛 앱 재생 테스트** (`apps/server/src/sync/v2/old-app-replay.db.test.ts`): 지원 구간 `[MIN_SCHEMA, SCHEMA_VERSION]` 의 모든 스냅샷에 대해, 그 버전만 아는 클라이언트가 지금 서버로 모든 레코드를 만들고 받고 읽을 수 있는지, 새 기기가 쓴 레코드를 옛 앱이 패치해도 모르는 필드가 그대로인지 본다. 스냅샷을 추가하면 자동으로 대상이 된다.
- **서버 컬럼은 `schema.ts` → `pnpm --filter @seedbook/database db:generate` 로만** 바꾼다 (`packages/database/CLAUDE.md` "마이그레이션 규칙"). 추가는 nullable/default, 이름·타입 변경 금지. 컬럼 제거는 그 컬럼을 읽고 쓰는 코드를 먼저 배포한 **다음 PR** 에서 한다 — 서버는 새 마이그레이션을 적용한 뒤에 듣지만, 옛 서버가 내려가기 전과 롤백한 옛 이미지는 새 스키마에서 돈다. 서버 repo 는 정의·공통 열만 읽는다 (`select()` 로 모든 컬럼을 읽지 않는다).
- **릴리스 순서**:
  - 확장: **서버 먼저** 배포 → 앱은 아무 때나 (서버보다 먼저 깔린 앱은 409 로 잠깐 기다린다).
  - 깨는 변경: 앱 빌드 → **스토어 심사 통과 후 수동 출시로 대기** → **서버 배포 + backfill** (이때부터 옛 앱은 426, 기기 저장은 계속) → 바로 **앱 공개** (OTA 면 번들 배포).
- **PR 체크리스트** (정의·서버 컬럼·동기화 코드를 바꾼 PR 은 본문에 적는다):
  1. 정의를 바꿨는가? 손으로 쓴 사본이 남지 않았는가? (`SCHEMA_VERSION` 올림)
  2. `pnpm schema:check` 가 확장으로 분류하는가? 깨는 변경이면 `MIN_SCHEMA`·`up`·backfill 이 같은 PR 에 있는가?
  3. 대조 테스트(`test/domain-contract`)와 옛 앱 재생 테스트(`test:db`)가 통과하는가?
  4. 스냅샷(`schema-snapshots/`)을 고치거나 지우지 않았는가? 배포했다면 새 스냅샷을 남겼는가?
  5. 릴리스 순서(확장: 서버 먼저 / 깨는 변경: 심사 통과 → 서버 → 앱 공개)와, 컬럼 제거라면 앞선 코드 배포를 PR 본문에 적었는가?
- **도메인을 동기화에 추가하는 방법**(정의 → 서버 컬럼 → store 변환 → 버전 → dev 시드 다섯 단계)은 `sync-storage` 스킬.
- **dev 시드**: DB 표나 레코드 타입을 더하거나 바꾸면 시드도 같은 PR 에서 정한다 (`packages/database/CLAUDE.md` "시드 갱신 규칙").

## 계좌 나라·종류

**Account country & kind**: 계좌는 나라(`account.country`, ISO 3166-1 alpha-2, 기본 `KR` — v6)와 종류(`accountKind`)로 나눈다. 나라별 허용 종류 표는 `packages/domain/src/records/account.ts` 의 `ACCOUNT_KINDS_BY_COUNTRY` 한 곳 (KR: `general`·`isa`·`irp`·`pension`·`other`, 새 계좌 선택지는 `pickable`) 이고, 옛 앱이 만든 값(`LEGACY_ACCOUNT_KINDS`, `foreign`)도 계속 받는다 — 필드 검증은 open enum 이라 나라와 맞지 않는 종류를 거부하지 않는다 (검증 강화는 깨는 변경). 종류 이름은 `m.accounts_kind_<country 소문자>_<kind>` (`features/investments/utils/account-kind.ts`).

## database 패키지가 쓰는 모듈

- database 패키지가 import 하는 domain 모듈은 다른 모듈을 import 하지 않는다 (`packages/domain/src/database-imports.test.ts`, 자세한 것은 `app-structure` 스킬).

## Key Files

- Record definitions + schema versions: `packages/domain/src/records/`, `packages/domain/src/version.ts`, `packages/domain/schema-snapshots/`
