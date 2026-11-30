// @vitest-environment node
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  classFinding,
  diffBaseline,
  findSeedUiIssues,
  loadSeedTheme,
  missingFrom,
  noCssFinding,
  readBaseline,
  scanApp,
  textsOf,
} from "./seed-ui-guard";

const theme = await loadSeedTheme();

const texts = (source: string, file = "a.tsx") =>
  findSeedUiIssues(source, file).map((found) => found.text);

describe("findSeedUiIssues — raw interactive elements", () => {
  it("finds raw button, input and textarea", () => {
    expect(
      texts(`<div>\n  <button type="button">a</button>\n  <input />\n  <textarea />\n</div>`)
    ).toEqual(["<button>", "<input>", "<textarea>"]);
  });

  it("does not count SEED components (capitalized)", () => {
    expect(texts(`<ActionButton onClick={go}>저장</ActionButton><TextField />`)).toEqual([]);
  });

  it("finds a hand-made role on a plain element", () => {
    expect(texts(`<div role="button" tabIndex={0}>a</div><span role="tab" />`)).toEqual([
      'role="button" on <div>',
      'role="tab" on <span>',
    ]);
  });

  it("ignores non-interactive roles", () => {
    expect(texts(`<div role="status" /><ul role="list" />`)).toEqual([]);
  });

  it("finds onClick on a non-interactive element, past arrow functions in the tag", () => {
    expect(texts(`<li className="row" onClick={() => (a > b ? go() : stop())}>a</li>`)).toEqual([
      "onClick on <li>",
    ]);
  });

  it("does not report onClick on the raw button twice", () => {
    expect(texts(`<button onClick={go}>a</button>`)).toEqual(["<button>"]);
  });

  it("does not read a generic or a comparison as a tag", () => {
    expect(texts(`const s = useState<string>(""); if (a<b) {}`)).toEqual([]);
  });

  it("skips elements in comments and strings", () => {
    expect(texts(`// <button>\n/* <input /> */\nconst s = "<select>";`)).toEqual([]);
  });
});

describe("findSeedUiIssues — colors and spacing", () => {
  it("finds hex and color functions in strings", () => {
    expect(
      texts(`const a = "#2F8A40"; const b = { boxShadow: "0 0 4px rgba(0,0,0,.1)" };`)
    ).toEqual(["#2f8a40", "rgba("]);
  });

  it("finds tailwind arbitrary values and default palette colors in class names", () => {
    expect(texts(`<p className="t4-bold mt-[2px] text-red-600 dark:bg-white">a</p>`)).toEqual([
      "mt-[2px]",
      "text-red-600",
      "bg-white",
    ]);
  });

  it("finds tailwind numeric spacing but not SEED spacing or zero", () => {
    expect(texts(`<div className="p-4 gap-x2 px-x4 inset-0 -mt-2" />`)).toEqual(["p-4", "-mt-2"]);
  });

  it("accepts SEED color tokens", () => {
    expect(
      texts(
        `<div className="bg-bg-layer-default text-fg-neutral border-stroke-neutral-muted bg-palette-blue-500 rounded-r3" />`
      )
    ).toEqual([]);
  });

  it("finds class names inside template literals but not inside their expressions", () => {
    expect(texts(`<div className={\`h-[6px] \${open ? "p-x4" : "p-3"}\`} />`)).toEqual([
      "h-[6px]",
      "p-3",
    ]);
  });

  it("reads colors from CSS files", () => {
    expect(
      texts(`.a { color: #2f8a40; /* #ffffff */ background: var(--seed-x); }`, "a.css")
    ).toEqual(["#2f8a40"]);
  });

  it("does not read a quote inside a regex as a string", () => {
    expect(texts(`const re = /["']/g;\nconst c = "#fff";`)).toEqual(["#fff"]);
  });
});

describe("classFinding", () => {
  it("strips variants and important marks", () => {
    expect(classFinding("!bg-[#FEE500]")).toBe("bg-[#FEE500]");
    expect(classFinding("max-[359px]:p-x2")).toBeNull();
    expect(classFinding("group-has-[input:focus]:text-fg-neutral")).toBeNull();
    expect(classFinding("[&>svg]:size-x5")).toBeNull();
  });

  it("accepts arbitrary values made only of a SEED variable or the safe area", () => {
    expect(classFinding("top-[var(--seed-dimension-x6)]")).toBeNull();
    expect(classFinding("-top-[var(--seed-dimension-x0_5)]")).toBeNull();
    expect(classFinding("pt-[env(safe-area-inset-top)]")).toBeNull();
    expect(classFinding("pb-[calc(env(safe-area-inset-bottom)+24px)]")).toBe(
      "pb-[calc(env(safe-area-inset-bottom)+24px)]"
    );
  });

  it("accepts arbitrary values that are not design values", () => {
    expect(classFinding("transition-[height]")).toBeNull();
  });
});

describe("noCssFinding — SEED token classes that make no CSS", () => {
  it("finds a SEED value on a utility the SEED theme does not define", () => {
    expect(noCssFinding("inset-y-x3", theme)).toBe("no CSS: inset-y-x3");
    expect(noCssFinding("top-x2", theme)).toBe("no CSS: top-x2");
    expect(noCssFinding("translate-x-x2", theme)).toBe("no CSS: translate-x-x2");
  });

  it("finds a negative SEED spacing, keeping the variant", () => {
    expect(noCssFinding("-mx-x4", theme)).toBe("no CSS: -mx-x4");
    expect(noCssFinding("md:-mt-x10", theme)).toBe("no CSS: md:-mt-x10");
  });

  it("accepts SEED utilities that the theme defines", () => {
    for (const token of [
      "p-x4",
      "mx-x4",
      "gap-x-x2",
      "size-x8",
      "w-x1",
      "rounded-r3",
      "rounded-r-full",
      "shadow-s1",
      "dark:p-x2",
      "max-[359px]:px-spacing-x-global-gutter",
    ]) {
      expect(noCssFinding(token, theme), token).toBeNull();
    }
  });

  it("accepts the arbitrary-value forms used instead", () => {
    expect(noCssFinding("inset-y-[var(--seed-dimension-x3)]", theme)).toBeNull();
    expect(noCssFinding("-mx-[var(--seed-dimension-x4)]", theme)).toBeNull();
  });

  it("ignores words that do not end in a SEED value", () => {
    expect(noCssFinding("pre-line", theme)).toBeNull();
    expect(noCssFinding("needs-rebalancing", theme)).toBeNull();
    expect(noCssFinding("w-full", theme)).toBeNull();
  });

  it("is reported from class names, not from comments", () => {
    expect(
      findSeedUiIssues(
        `// Tailwind 의 \`-mx-x4\` 는 CSS 가 없다\n<span className="absolute inset-y-x3 left-0 w-x1" />`,
        "a.tsx",
        theme
      ).map((found) => found.text)
    ).toEqual(["no CSS: inset-y-x3"]);
  });
});

describe("seed-ignore", () => {
  it("skips a line marked seed-ignore and the line below the mark", () => {
    expect(
      texts(
        `const k = "#FEE500"; // seed-ignore: 카카오 로그인 가이드 색\n{/* seed-ignore: 파일 선택 창 */}\n<input type="file" />`
      )
    ).toEqual([]);
  });

  it("needs a reason", () => {
    expect(texts(`const k = "#FEE500"; // seed-ignore:`)).toEqual(["#fee500"]);
  });
});

describe("diffBaseline", () => {
  it("reports a new finding in a known file and a gone one", () => {
    expect(
      diffBaseline({ "a.tsx": ["<button>", "<button>"] }, { "a.tsx": ["<button>", "p-4"] })
    ).toEqual({ added: { "a.tsx": ["<button>"] }, removed: { "a.tsx": ["p-4"] } });
  });

  it("counts repeats", () => {
    expect(missingFrom(["<button>", "<button>"], ["<button>"])).toEqual(["<button>"]);
  });
});

describe("scanApp", () => {
  it("fails a new raw button in a new screen file (mutation check)", () => {
    const root = mkdtempSync(join(tmpdir(), "seed-ui-"));
    mkdirSync(join(root, "app/home"), { recursive: true });
    mkdirSync(join(root, "seed-design/ui"), { recursive: true });
    mkdirSync(join(root, "features/garden/plant-3d"), { recursive: true });
    writeFileSync(
      join(root, "app/home/new-row.tsx"),
      `<button onClick={go}>행</button>\n<span className="absolute inset-y-x3" />`
    );
    // 예외 범위 — SEED 스니펫, 3D 정원, 테스트
    writeFileSync(join(root, "seed-design/ui/list.tsx"), `<button />`);
    writeFileSync(join(root, "features/garden/plant-3d/leaf.ts"), `const c = "#2f8a40";`);
    writeFileSync(join(root, "app/home/new-row.test.tsx"), `<button />`);

    const { added } = diffBaseline(textsOf(scanApp(root, theme)), {});
    expect(added).toEqual({ "app/home/new-row.tsx": ["<button>", "no CSS: inset-y-x3"] });
  });
});

describe("SEED UI (ratchet)", () => {
  const { added, removed } = diffBaseline(textsOf(scanApp(undefined, theme)), readBaseline());

  it("adds no new non-SEED UI — use a SEED component/token, or `// seed-ignore: <reason>`", () => {
    expect(added).toEqual({});
  });

  it("baseline is lowered after moving to SEED (pnpm --filter @seedbook/mobile seed-ui:baseline)", () => {
    expect(removed).toEqual({});
  });
});
