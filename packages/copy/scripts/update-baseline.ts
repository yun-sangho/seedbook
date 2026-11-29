import { relative } from "node:path";
import { REPO_ROOT } from "./catalog";
import {
  BASELINE_PATH,
  diffBaseline,
  readBaseline,
  scanRepo,
  textsOf,
  writeBaseline,
} from "./hardcoded-copy";

/**
 * 하드코딩 한글 기준선을 지금 문구로 줄인다 (`pnpm --filter @seedbook/copy baseline`). 기준선에 없는 새 문구가
 * 있으면 쓰지 않고 실패한다 — 새 문구는 카탈로그에 넣는다. 꼭 넣어야 하면 `--allow-new` (PR 에 이유를 적는다).
 */
const allowNew = process.argv.includes("--allow-new");
const current = textsOf(scanRepo());
const { added } = diffBaseline(current, readBaseline());
if (Object.keys(added).length > 0 && !allowNew) {
  for (const [file, texts] of Object.entries(added)) {
    for (const text of texts) console.error(`${file}: + ${text}`);
  }
  console.error("기준선에 없는 한글 문구다. 새 문구는 packages/copy/messages/ko.json 에 넣는다.");
  process.exit(1);
}
writeBaseline(current);
console.log(`${relative(REPO_ROOT, BASELINE_PATH)}: 파일 ${Object.keys(current).length}개`);
