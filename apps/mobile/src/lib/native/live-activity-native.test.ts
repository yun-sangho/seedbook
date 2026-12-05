import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { sessionFixture, taskFixture } from "@mobile/features/rebalancing/testing/fixtures";
import { rebalancingLiveCard } from "@mobile/features/rebalancing/utils/live-card";
import { describe, expect, it } from "vitest";

/**
 * 리밸런싱 진행 카드의 네이티브 쪽과 맞는지 본다.
 *
 * - `RebalancingActivityAttributes.swift` 는 위젯 익스텐션과 로컬 플러그인 패키지에 같은 내용으로 두 벌 있다 — ActivityKit 이
 *   타입 이름으로 짝을 맞추므로 하나만 고치면 카드가 뜨지 않거나 비어 보인다.
 * - 웹이 보내는 카드(`RebalancingLiveCard`)의 필드는 플러그인 `CardPayload` 가 모두 읽어야 한다 (Swift `Decodable` 은 없는 필드를
 *   만나면 카드 전체를 버린다).
 */
const REPO = resolve(__dirname, "../../../../..");
const read = (path: string) => readFileSync(resolve(REPO, path), "utf8");

const WIDGET_ATTRIBUTES =
  "apps/mobile/ios/App/SeedbookLiveActivity/RebalancingActivityAttributes.swift";
const PLUGIN_ATTRIBUTES =
  "packages/native-plugins/ios/Sources/SeedbookNativePlugins/RebalancingActivityAttributes.swift";
const PLUGIN =
  "packages/native-plugins/ios/Sources/SeedbookNativePlugins/SeedbookLiveActivityPlugin.swift";

/** Swift 구조체 본문에서 `var 이름:` 들 (계산 속성 `var x: T {` 는 뺀다). */
function storedFields(source: string, struct: string): string[] {
  const start = source.indexOf(`struct ${struct}`);
  expect(start).toBeGreaterThanOrEqual(0);
  const body = source.slice(start, source.indexOf("\n    }", start));
  return [...body.matchAll(/^\s+(?:public )?var (\w+): [^{\n]+$/gm)].map(
    (match) => match[1] as string
  );
}

describe("rebalancing live activity native files", () => {
  it("keeps the widget's and the plugin's attribute files identical", () => {
    expect(read(PLUGIN_ATTRIBUTES)).toBe(read(WIDGET_ATTRIBUTES));
  });

  it("decodes every field the app sends, and the app sends every field it decodes", () => {
    const s = sessionFixture({ tasks: [taskFixture()] });
    const card = rebalancingLiveCard({
      session: s,
      tasks: s.tasks,
      available: null,
      showDetails: true,
    });
    const attributes = read(WIDGET_ATTRIBUTES);

    expect(storedFields(read(PLUGIN), "CardPayload").sort()).toEqual(Object.keys(card).sort());
    expect(storedFields(attributes, "Item").sort()).toEqual(Object.keys(card.item ?? {}).sort());
  });
});
