import fs from "node:fs";
import { dirname, relative } from "node:path";
import { buildOutputs, PARAGLIDE_DIR, REPO_ROOT } from "./catalog";

/** 카탈로그 → 생성 파일 (`catalog.ts`). `src/paraglide/` 는 통째로 다시 쓴다 (지운 키의 파일이 남지 않게). */
const outputs = await buildOutputs();
fs.rmSync(PARAGLIDE_DIR, { recursive: true, force: true });
for (const [path, content] of outputs) {
  fs.mkdirSync(dirname(path), { recursive: true });
  fs.writeFileSync(path, content);
}
console.log(`문구 생성 파일 ${outputs.size}개 (${relative(REPO_ROOT, PARAGLIDE_DIR)} 외)`);
