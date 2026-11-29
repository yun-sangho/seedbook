import { relative } from "node:path";
import { REPO_ROOT } from "./catalog";
import { BASELINE_PATH, countsOf, readBaseline, scanRepo, writeBaseline } from "./hardcoded-copy";

/**
 * 하드코딩 한글 기준선을 지금 개수로 줄인다 (`pnpm --filter @seedbook/copy baseline`). 늘어난 파일이 있으면
 * 쓰지 않고 실패한다 — 새 문구는 카탈로그에 넣는다. 꼭 늘려야 하면 `--allow-increase` (PR 에 이유를 적는다).
 */
const allowIncrease = process.argv.includes("--allow-increase");
const current = countsOf(scanRepo());
const baseline = readBaseline();
const increased = Object.entries(current).filter(([file, count]) => count > (baseline[file] ?? 0));
if (increased.length > 0 && !allowIncrease) {
  for (const [file, count] of increased) {
    console.error(`${file}: ${baseline[file] ?? 0} → ${count}`);
  }
  console.error("한글 문구가 늘었다. 새 문구는 packages/copy/messages/ko.json 에 넣는다.");
  process.exit(1);
}
writeBaseline(current);
console.log(`${relative(REPO_ROOT, BASELINE_PATH)}: 파일 ${Object.keys(current).length}개`);
