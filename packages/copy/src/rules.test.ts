import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { lintCopy } from "./rules";

const catalog = Object.fromEntries(
  Object.entries(
    JSON.parse(readFileSync(new URL("../messages/ko.json", import.meta.url), "utf8")) as Record<
      string,
      unknown
    >
  ).filter(([key]) => key !== "$schema")
) as Record<string, string>;

function rulesOf(key: string, text: string) {
  return lintCopy({ [key]: text }).map((issue) => `${issue.severity}:${issue.rule}`);
}

describe("copy rules on the catalog", () => {
  it("has no errors", () => {
    const errors = lintCopy(catalog).filter((issue) => issue.severity === "error");
    expect(errors).toEqual([]);
  });
});

describe("brand", () => {
  it("rejects 시드북 in a Korean sentence", () => {
    expect(rulesOf("settings_x_title", "시드북에서 받아요")).toEqual(["error:brand"]);
  });

  it("rejects Seedbook in a Korean sentence", () => {
    expect(rulesOf("settings_x_title", "Seedbook 앱에서 받아요")).toEqual(["error:brand"]);
  });

  it("accepts 씨드북", () => {
    expect(rulesOf("settings_x_title", "씨드북 앱에서 받아요")).toEqual([]);
  });
});

describe("investment advice", () => {
  it.each([
    "지금 이 종목을 사세요",
    "삼성전자를 매수하세요",
    "지금 팔아야 해요",
    "추천 종목",
    "유망한 ETF",
    "수익 보장",
    "곧 오를 거예요",
  ])("rejects %s", (text) => {
    expect(rulesOf("home_x_body", text)).toContain("error:investment-advice");
  });

  it.each(["목표보다 6.2%p 많아요", "평가금액이 목표에 닿았어요", "검사세요 아님 — 하세요"])(
    "accepts %s",
    (text) => {
      expect(rulesOf("home_x_body", text)).toEqual([]);
    }
  );

  it("rejects trade words only in push copy", () => {
    expect(rulesOf("push_drift_body", "매수 주문을 확인해요")).toContain("error:investment-advice");
    expect(rulesOf("rebalancing_order_title", "매수 주문")).toEqual([]);
  });
});

describe("plain words", () => {
  it("warns on 이격 anywhere", () => {
    expect(rulesOf("portfolios_x_title", "이격 기준")).toEqual(["warning:plain-words"]);
  });

  it("warns on 리밸런싱 and 수확 only on the site", () => {
    expect(rulesOf("site_hero_title", "리밸런싱과 수확")).toEqual([
      "warning:plain-words",
      "warning:plain-words",
    ]);
    expect(rulesOf("settings_x_title", "리밸런싱")).toEqual([]);
  });

  it("suggests the plain word", () => {
    expect(lintCopy({ portfolios_x_title: "이격" })[0]?.suggestion).toBe("기준 벗어남");
  });
});

describe("format", () => {
  it.each([" 앞 공백", "뒤 공백 ", "두  칸", "줄\n바꿈", ""])("rejects %j", (text) => {
    expect(rulesOf("settings_x_title", text)).toContain("error:format");
  });

  it.each(["Settings_x", "settings", "settings-menu-title", "unknown_x_title"])(
    "rejects the key name %s",
    (key) => {
      expect(rulesOf(key, "설정")).toEqual(["error:format"]);
    }
  );
});

describe("length", () => {
  it("warns on a long push title", () => {
    expect(rulesOf("push_goal_title", "가".repeat(31))).toEqual(["warning:length"]);
    expect(rulesOf("push_goal_title", "가".repeat(30))).toEqual([]);
  });
});
