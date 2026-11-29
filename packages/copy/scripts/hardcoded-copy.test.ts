import { describe, expect, it } from "vitest";
import { countsOf, findHardcodedCopy, readBaseline, scanRepo } from "./hardcoded-copy";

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

describe("hardcoded Korean copy (ratchet)", () => {
  const scan = scanRepo();
  const current = countsOf(scan);
  const baseline = readBaseline();

  it("does not grow — new copy goes to packages/copy/messages/ko.json", () => {
    const grown = Object.entries(current)
      .filter(([file, count]) => count > (baseline[file] ?? 0))
      .map(([file, count]) => ({
        file,
        baseline: baseline[file] ?? 0,
        now: count,
        found: (scan.get(file) ?? []).map((item) => `${item.line}: ${item.text}`),
      }));
    expect(grown).toEqual([]);
  });

  it("baseline is lowered after moving copy (pnpm --filter @seedbook/copy baseline)", () => {
    const shrunk = Object.entries(baseline)
      .filter(([file, count]) => (current[file] ?? 0) < count)
      .map(([file, count]) => `${file}: ${count} → ${current[file] ?? 0}`);
    expect(shrunk).toEqual([]);
  });
});
