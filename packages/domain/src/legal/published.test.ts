import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LEGAL_DOCUMENT_VERSIONS, type LegalDocumentVersion } from "./index";

/**
 * 레포의 약관·개인정보처리방침 버전마다 내용의 체크섬을 `legal-published.json` 에 적어 두고, 버전 파일이
 * 바뀌면 실패한다. 공개(`legal:publish`)한 버전은 고치지 않는다 — 바꾸려면 새 버전 파일을 더한다.
 *
 * 새 버전을 더할 때만 이 파일에 한 줄을 더한다 (실패 메시지가 넣을 값을 보여 준다). 체크섬은 공개 스크립트가
 * "같은 내용"으로 보는 필드 전부(`sameContent`)를 덮는다.
 *
 * 규칙: 앱 출시 전(사용자 없음)에는 버전 파일을 제자리에서 고치고 이 기준을 갱신할 수 있다. 출시 뒤에는
 * 이미 있는 줄을 고치거나 지우지 않는다 — 바꾸려면 새 버전 파일을 더한다.
 */

const PUBLISHED: Record<string, string> = JSON.parse(
  readFileSync(new URL("./legal-published.json", import.meta.url), "utf8")
);

function checksum(version: LegalDocumentVersion): string {
  const content = [
    version.title,
    version.effectiveDate,
    version.requiresConsent,
    version.summary,
    version.body,
  ];
  return createHash("sha256").update(JSON.stringify(content)).digest("hex");
}

const keyOf = (version: LegalDocumentVersion) => `${version.document}@${version.version}`;

describe("legal-published.json", () => {
  it.each(LEGAL_DOCUMENT_VERSIONS.map((v) => [keyOf(v), v] as const))(
    "%s matches its recorded checksum",
    (key, version) => {
      const actual = checksum(version);
      expect(
        PUBLISHED[key],
        PUBLISHED[key] === undefined
          ? `새 버전이면 legal-published.json 에 "${key}": "${actual}" 를 더해요`
          : "공개한 버전은 고치지 않아요 — 바꾸려면 새 버전 파일을 더해요"
      ).toBe(actual);
    }
  );

  it("keeps an entry for every version it has recorded", () => {
    // 줄을 지워 체크섬을 피하지 못하게 — 기록한 버전은 레포에 계속 있어야 한다.
    const inRepo = new Set(LEGAL_DOCUMENT_VERSIONS.map(keyOf));
    expect(Object.keys(PUBLISHED).filter((key) => !inRepo.has(key))).toEqual([]);
  });
});
