import fs from "node:fs";
import { relative } from "node:path";
import { buildOutputs, existingLocaleFiles, REPO_ROOT } from "./catalog";

/** 카탈로그 → 생성 파일 (`catalog.ts`). 지운 언어의 생성 파일도 지운다. */
const outputs = buildOutputs();
for (const path of existingLocaleFiles()) {
  if (!outputs.has(path)) fs.rmSync(path);
}
for (const [path, content] of outputs) fs.writeFileSync(path, content);
console.log([...outputs.keys()].map((path) => relative(REPO_ROOT, path)).join("\n"));
