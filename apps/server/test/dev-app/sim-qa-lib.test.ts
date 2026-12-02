import { describe, expect, it } from "vitest";
import {
  DEV_BUNDLE_ID,
  findExpression,
  formatAgentRow,
  openUrlArgument,
  parseAgentRows,
  pickAgentTarget,
  pickAppPage,
  pushPayload,
  screenTextExpression,
  tapExpression,
  typeExpression,
  webInspectorSocketFor,
} from "../../../../scripts/sim-qa-lib.mjs";

const OWN = "8EC3F055-8C83-48B7-8033-7241BC7C24DC";
const OTHER = "69FCA0ED-4065-4F00-B308-7CEF1673BBD0";
const devices = "/Users/me/Library/Developer/CoreSimulator/Devices";

describe("webInspectorSocketFor", () => {
  const ps = [
    `  501 launchd_sim ${devices}/${OTHER}/data/var/run/launchd_bootstrap.plist`,
    `  777 launchd_sim ${devices}/${OWN}/data/var/run/launchd_bootstrap.plist`,
    "  900 /usr/bin/some-other-process",
  ].join("\n");
  const lsof = [
    "p501",
    "f10",
    "n/private/var/tmp/com.apple.launchd.AAA/com.apple.webinspectord_sim.socket",
    "p777",
    "f5",
    "n->0x4d9201558d151305",
    "f10",
    "n/private/var/tmp/com.apple.launchd.BBB/com.apple.webinspectord_sim.socket",
  ].join("\n");

  it("picks the socket opened by this simulator's launchd_sim, not another session's", () => {
    expect(webInspectorSocketFor(OWN, ps, lsof)).toBe(
      "/private/var/tmp/com.apple.launchd.BBB/com.apple.webinspectord_sim.socket"
    );
  });

  it("returns null when the simulator is not running", () => {
    expect(webInspectorSocketFor("00000000-0000-0000-0000-000000000000", ps, lsof)).toBeNull();
  });
});

describe("pickAppPage", () => {
  it("picks the app WebView page and skips other pages", () => {
    const pages = [
      { url: "https://example.com/", webSocketDebuggerUrl: "ws://localhost:1/devtools/page/1" },
      {
        url: "capacitor://localhost/home",
        webSocketDebuggerUrl: "ws://localhost:1/devtools/page/2",
      },
    ];
    expect(pickAppPage(pages)?.webSocketDebuggerUrl).toBe("ws://localhost:1/devtools/page/2");
  });

  it("returns null when no inspectable app page is listed", () => {
    expect(pickAppPage([])).toBeNull();
    expect(pickAppPage([{ url: "capacitor://localhost/home" }])).toBeNull();
  });
});

describe("page expressions", () => {
  it("embeds targets and text as JSON string literals", () => {
    expect(tapExpression('say "hi"')).toContain('find("say \\"hi\\"")');
    expect(typeExpression("이름", "a'b")).toContain('"a\'b"');
    expect(findExpression("text=확인")).toContain('find("text=확인")');
  });

  it("produces syntactically valid JavaScript", () => {
    for (const source of [
      tapExpression("개발용 빠른 로그인"),
      typeExpression("css=input[name=amount]", "1000"),
      findExpression("홈"),
      screenTextExpression(),
      screenTextExpression({ all: true }),
    ]) {
      expect(() => new Function(`return ${source}`)).not.toThrow();
    }
  });
});

describe("parseAgentRows / pickAgentTarget", () => {
  const rows = parseAgentRows([
    "e24|tap|tab|홈|1.0|",
    "e32|tap|tab|내 정보|0.0|",
    "e154|tap|button|now, QA 공지, 누르면 알림함이 열려요||ShortLook.Platter.Content.Seamless",
    "e156|text|text|QA 공지||NotificationTitle",
    "e40|tap|button|Allow||",
  ]);

  it("parses ref, actions, role, label, value and identifier", () => {
    expect(rows[2]).toEqual({
      ref: "e154",
      actions: ["tap"],
      role: "button",
      label: "now, QA 공지, 누르면 알림함이 열려요",
      value: "",
      id: "ShortLook.Platter.Content.Seamless",
    });
  });

  it("finds a notification banner by part of its label, using only tappable rows", () => {
    expect(pickAgentTarget(rows, "QA 공지")?.id).toBe("ShortLook.Platter.Content.Seamless");
  });

  it("refuses a tappable row without an identifier", () => {
    expect(() => pickAgentTarget(rows, "Allow")).toThrow(/식별자/);
  });

  it("refuses ambiguous partial matches", () => {
    const twoBanners = parseAgentRows([
      "e1|tap|button|now, QA 공지 1||A",
      "e2|tap|button|now, QA 공지 2||B",
    ]);
    expect(() => pickAgentTarget(twoBanners, "QA 공지")).toThrow(/여럿/);
  });

  it("prefers an exact label over partial ones and returns null when nothing matches", () => {
    const tabs = parseAgentRows(["e1|tap|tab|계좌||accounts", "e2|tap|tab|계좌 추가||add"]);
    expect(pickAgentTarget(tabs, "계좌")?.id).toBe("accounts");
    expect(pickAgentTarget(tabs, "설정")).toBeNull();
  });

  it("formats rows for the ui listing", () => {
    expect(formatAgentRow(rows[0]!)).toBe('tab "홈" [1.0]');
    expect(formatAgentRow(rows[3]!)).toBe('text "QA 공지" (id=NotificationTitle)');
  });
});

describe("pushPayload", () => {
  it("targets Seedbook Dev and puts tap data where the app reads it", () => {
    expect(pushPayload({ kind: "drift", portfolioId: "p1", title: "t", body: "b" })).toEqual({
      "Simulator Target Bundle": DEV_BUNDLE_ID,
      aps: { alert: { title: "t", body: "b" }, sound: "default" },
      kind: "drift",
      portfolioId: "p1",
    });
  });
});

describe("openUrlArgument", () => {
  it("passes URLs with a scheme through", () => {
    expect(openUrlArgument("https://seedbook.boogie.ing/")).toBe("https://seedbook.boogie.ing/");
  });

  it("opens an in-app path in Seedbook Dev through its own URL scheme", () => {
    expect(openUrlArgument("/accounts/a1")).toBe("seedbook-dev://accounts/a1");
    expect(openUrlArgument("/home")).toBe("seedbook-dev://home");
  });

  it("rejects scheme-less values", () => {
    expect(() => openUrlArgument("example.com")).toThrow(/스킴/);
    expect(() => openUrlArgument("")).toThrow();
  });
});
