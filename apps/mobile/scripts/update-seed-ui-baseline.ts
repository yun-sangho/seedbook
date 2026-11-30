import { relative } from "node:path";
import {
  APP_ROOT,
  BASELINE_PATH,
  diffBaseline,
  loadSeedTheme,
  readBaseline,
  scanApp,
  textsOf,
  writeBaseline,
} from "./seed-ui-guard.ts";

/**
 * SEED 가드 기준선을 지금 코드로 줄인다 (`pnpm --filter @seedbook/mobile seed-ui:baseline`). 기준선에 없는 새 것이
 * 있으면 쓰지 않고 실패한다 — SEED 컴포넌트·토큰으로 바꾸거나 그 줄에 `// seed-ignore: <이유>`. 꼭 기준선에
 * 넣어야 하면 `--allow-new` (PR 본문에 어떤 SEED 컴포넌트를 봤고 왜 안 되는지 적는다).
 */
const allowNew = process.argv.includes("--allow-new");
const current = textsOf(scanApp(undefined, await loadSeedTheme()));
const { added } = diffBaseline(current, readBaseline());
if (Object.keys(added).length > 0 && !allowNew) {
  for (const [file, texts] of Object.entries(added)) {
    for (const text of texts) console.error(`${file}: + ${text}`);
  }
  console.error(
    "기준선에 없는 SEED 밖 UI 다. SEED 컴포넌트·토큰으로 바꾸거나 `// seed-ignore: <이유>` 를 단다."
  );
  process.exit(1);
}
writeBaseline(current);
console.log(`${relative(APP_ROOT, BASELINE_PATH)}: 파일 ${Object.keys(current).length}개`);
