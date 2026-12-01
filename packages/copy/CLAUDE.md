# packages/copy — 문구 카탈로그

문구 카탈로그·생성기·규칙(개발용)이다. 문구를 더하거나 고칠 때의 규칙이고, 레포 전체 규칙은 루트 `CLAUDE.md`. 검수 앱·다국어·키 이름·하드코딩 한글 가드·문구 규칙 상세는 `copy-catalog` 스킬.

사용자에게 보이는 문구는 키로 찾는다 (`m.<키>(매개변수)`, 자체 생성기 — 라이브러리 없음). 지금은 설정 화면(`app/settings`, 설정 화면 제목)만 옮겼고 나머지 구역은 한 PR 씩 옮긴다.

- **새 문구는 카탈로그에**: 키를 더하고 `pnpm --filter @seedbook/copy generate` → 화면·도메인 코드는 `import { m } from "@seedbook/domain/copy"` (database 가 닿는 domain 파일은 `@seedbook/domain/copy.generated`) 로 `m.<키>({ 매개변수 })`. 생성 파일(`packages/domain/src/copy*.generated.ts`)은 고치지 않는다 — `generated.test.ts` 가 카탈로그와 같은지, 쓰지 않는 키가 없는지 본다.
- **문구 형식**: ICU MessageFormat 의 일부 — `{name}`, `{n, plural, =0 {…} one {…} other {…}}` (`#` = 숫자), `{x, select, a {…} other {…}}`, 따옴표(`'{'`·`''`). 바뀌는 값(금액·날짜·이름)은 코드에서 포맷해 넘기고, 문장을 조각으로 잇지 않는다 (삼항으로 고르는 문장은 키 두 개나 `select`).
- **키를 바꿀 때**: 뜻이나 매개변수가 바뀌면 **새 키**를 쓴다 — 옛 앱이 같은 키를 옛 매개변수로 부르고, 서버 문구도 키로 내려간다. 서버 문구는 받을 때 검사해 모르는 키·문법 오류·기본 문구에 없는 매개변수면 버리고 사본을 쓴다 (`checkCopyText`).
- **이전할 때는 글자 하나 바꾸지 않는다**: 화면 문구는 그대로, 기존 테스트는 고치지 않고 통과해야 한다. 문구 다듬기는 옮긴 뒤 따로 (`copy(...)` PR).
- 문구 검수 앱·원본/지금 문구/사본의 역할·다국어·키 이름·서버에서 `m` 쓰기·**하드코딩 한글 가드**(새 한글 문자열이 생기면 CI 실패)·**문구 규칙**(서비스 이름 "씨드북", 사고팔라는 말 금지 등)은 `copy-catalog` 스킬.

## Key Files

- Copy: `packages/copy/messages/ko.json` (키·처음 문구), `packages/copy/scripts/catalog.ts` (생성기), `packages/copy/src/rules.ts` (문구 규칙), `packages/domain/src/copy-runtime.ts` (런타임), `packages/domain/src/copy.ts` (`m`)
