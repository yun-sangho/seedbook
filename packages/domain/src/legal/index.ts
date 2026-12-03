import { privacy20261201 } from "./documents/privacy-2026-12-01";
import { privacy20261214 } from "./documents/privacy-2026-12-14";
import { terms20261201 } from "./documents/terms-2026-12-01";
import type { LegalDocumentVersion } from "./types";

export * from "./markdown";
export * from "./types";

/**
 * 레포에 있는 모든 버전. 새 버전은 `documents/` 에 파일을 추가하고 여기에 넣는다.
 * `db:legal:publish` 가 이 목록을 DB 에 공개하고, 웹은 DB 를 읽지 못할 때 이 목록으로 대신 보여 준다.
 *
 * 출시 전(가입자 없음, 2026-12-01 결정)에 그때까지의 개정을 모두 지우고 문서마다 첫 버전 하나로 합쳤다.
 * 운영 DB 에 남은 옛 버전은 `legal:prune` 이 지운다. 이제부터는 공개한 버전을 고치지 않고 새 버전을 더한다.
 */
export const LEGAL_DOCUMENT_VERSIONS: readonly LegalDocumentVersion[] = [
  terms20261201,
  privacy20261201,
  privacy20261214,
];
