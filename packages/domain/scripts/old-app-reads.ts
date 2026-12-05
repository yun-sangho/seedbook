/**
 * `pnpm --filter @seedbook/domain --silent schema:old-app-reads <버전>...` — 지금 정의로 쓴 기기 행을 그 버전의 앱이
 * 읽지 못하게 하는 정의 변경을 JSON (`{ "<버전>": ["<경로>: <변경>", …] }`) 으로 낸다. 출시 스냅샷이 없는 버전은
 * 빠진다. `bundle:local publish` 가 지원 스토어 빌드마다 부른다 (`apps/mobile/scripts/bundle-local-lib.ts`
 * `schemaProblems`).
 */
import { unreadableByOldApp } from "../src/compat";
import { currentSnapshot, readReleasedSnapshots } from "./snapshot-files";

const versions = process.argv.slice(2).map(Number);
if (versions.length === 0 || versions.some((v) => !Number.isSafeInteger(v))) {
  console.error("사용법: schema:old-app-reads <스키마 버전>...");
  process.exit(1);
}
const current = currentSnapshot();
const released = readReleasedSnapshots();
const result: Record<number, string[]> = {};
for (const version of versions) {
  const old = released.find((s) => s.schemaVersion === version);
  if (!old) continue;
  result[version] = unreadableByOldApp(old, current).map((c) => `${c.path}: ${c.message}`);
}
console.log(JSON.stringify(result));
