// @vitest-environment node
import { fileURLToPath } from "node:url";
import { build, type Rollup } from "vite";
import { describe, expect, it } from "vitest";

const ENTRY = fileURLToPath(new URL("./dev-tools.tsx", import.meta.url));

/** `dev-tools.tsx` 만 앱 빌드처럼(`NODE_ENV` 를 상수로) 묶은 결과의 코드 전부. */
async function bundle(nodeEnv: "production" | "development"): Promise<string> {
  const result = (await build({
    configFile: false,
    logLevel: "silent",
    define: { "process.env.NODE_ENV": JSON.stringify(nodeEnv) },
    build: {
      write: false,
      minify: true,
      lib: { entry: ENTRY, formats: ["es"], fileName: "dev-tools" },
      rollupOptions: { external: () => false },
    },
    plugins: [
      {
        name: "stub-dev-fab",
        // FAB 본문은 무거운 앱 코드를 끌어온다 — 빠지는지만 보면 되므로 표시 문자열 하나로 바꾼다.
        load(id) {
          if (!id.endsWith("/dev-fab.tsx")) return null;
          return 'export default function DevFab() { return "DEV_FAB_MARKER"; }';
        },
      },
    ],
  })) as Rollup.RollupOutput | Rollup.RollupOutput[];
  const outputs = Array.isArray(result) ? result : [result];
  return outputs
    .flatMap((o) => o.output)
    .map((chunk) => (chunk.type === "chunk" ? chunk.code : ""))
    .join("\n");
}

describe("DevTools in the app bundle", () => {
  it("leaves the dev FAB out of a production build", async () => {
    expect(await bundle("production")).not.toContain("DEV_FAB_MARKER");
  }, 30_000);

  it("keeps it in a development build (the check above can fail)", async () => {
    expect(await bundle("development")).toContain("DEV_FAB_MARKER");
  }, 30_000);
});
