import { describe, expect, it } from "vitest";
import {
  diffBaseline,
  findHardcodedCopy,
  missingFrom,
  normalizeCopyText,
  readBaseline,
  scanRepo,
  textsOf,
} from "./hardcoded-copy";

const texts = (source: string) => findHardcodedCopy(source).map((found) => found.text);

describe("findHardcodedCopy", () => {
  it("finds Korean string literals of every quote style", () => {
    expect(texts(`const a = "설정"; const b = '앱'; const c = \`버전 \${v}\`;`)).toEqual([
      "설정",
      "앱",
      `버전 \${v}`,
    ]);
  });

  it("finds JSX text and attribute values", () => {
    expect(texts(`<Item title="로그아웃">\n  탈퇴하기\n</Item>`)).toEqual(["로그아웃", "탈퇴하기"]);
  });

  it("splits JSX text around expressions", () => {
    expect(texts(`<p>밤 {start}시부터</p>`)).toEqual(["밤", "시부터"]);
  });

  it("skips comments", () => {
    expect(texts(`// 설정 화면\n/* 문구 */\nconst a = 1; /** 설명 */`)).toEqual([]);
  });

  it("skips ASCII-only strings", () => {
    expect(texts(`const a = "settings"; <p>Face ID</p>`)).toEqual([]);
  });

  it("does not read quotes inside a regex literal as a string", () => {
    expect(texts(`const re = /["']/g;\nconst a = "설정";`)).toEqual(["설정"]);
  });

  it("keeps JSX text after a self-closing tag", () => {
    expect(texts(`<br />안녕`)).toEqual(["안녕"]);
  });

  it("skips a line marked copy-ignore and the line below the mark", () => {
    expect(
      texts(
        `const bank = "국민은행"; // copy-ignore: 고유명사\n// copy-ignore: 데이터\nconst b = "신한";`
      )
    ).toEqual([]);
  });

  it("skips log calls", () => {
    expect(texts(`console.error("동기화 실패", error);`)).toEqual([]);
  });

  it("reports the line number", () => {
    expect(findHardcodedCopy(`const a = 1;\nconst b = "설정";`)[0]?.line).toBe(2);
  });
});

describe("normalizeCopyText", () => {
  it("collapses whitespace", () => {
    expect(normalizeCopyText("  여러   줄\n 문구 ")).toBe("여러 줄 문구");
  });

  it("drops template expressions so renaming a variable is the same text", () => {
    expect(normalizeCopyText(`\${row.label} 연결`)).toBe(
      normalizeCopyText(`\${account.name} 연결`)
    );
  });

  it("handles nested braces in template expressions", () => {
    expect(normalizeCopyText(`\${fn({ a: 1 })}개`)).toBe(`\${}개`);
  });
});

describe("diffBaseline", () => {
  it("reports a changed string in a file that has not moved yet", () => {
    const diff = diffBaseline({ "a.tsx": ["저장", "취소"] }, { "a.tsx": ["저장하기", "취소"] });
    expect(diff).toEqual({ added: { "a.tsx": ["저장"] }, removed: { "a.tsx": ["저장하기"] } });
  });

  it("does not care about order or line numbers", () => {
    expect(diffBaseline({ "a.tsx": ["가", "나"] }, { "a.tsx": ["나", "가"] })).toEqual({
      added: {},
      removed: {},
    });
  });

  it("counts a repeated string", () => {
    expect(missingFrom(["취소", "취소"], ["취소"])).toEqual(["취소"]);
  });

  it("reports strings in a file the baseline does not know", () => {
    expect(diffBaseline({ "new.tsx": ["새 문구"] }, {}).added).toEqual({ "new.tsx": ["새 문구"] });
  });
});

describe("hardcoded Korean copy (ratchet)", () => {
  const { added, removed } = diffBaseline(textsOf(scanRepo()), readBaseline());

  it("has no new strings — new copy goes to packages/copy/messages/ko.json", () => {
    expect(added).toEqual({});
  });

  it("baseline is lowered after moving copy (pnpm --filter @seedbook/copy baseline)", () => {
    expect(removed).toEqual({});
  });
});
