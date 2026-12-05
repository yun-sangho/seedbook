import type { LiveActivityPlugin } from "@mobile/lib/native/live-activity";
import { describe, expect, it, vi } from "vitest";
import { sessionFixture, taskFixture } from "../testing/fixtures";
import type { RebalancingSession } from "../types/types";
import type { RebalancingLiveCard } from "./live-card";
import type { LiveCardSettings } from "./live-card-settings";
import { createLiveCardSync } from "./live-card-sync";

function setup({
  sessions = [sessionFixture({ id: "s1", tasks: [taskFixture()] })],
  current = null as string | null,
} = {}) {
  const calls: string[] = [];
  const state = {
    sessions,
    settings: { enabled: true, hideDetails: false } as LiveCardSettings,
  };
  const plugin: LiveActivityPlugin = {
    status: async () => ({ supported: true, enabled: true }),
    show: async ({ card }) => {
      calls.push(`show ${card.sessionId} ${card.headline}`);
    },
    end: async () => {
      calls.push("end");
    },
    current: async () => ({ sessionId: current }),
  };
  const sync = createLiveCardSync({
    plugin,
    channelName: () => "리밸런싱 진행",
    sessions: () => state.sessions,
    settings: () => state.settings,
    buildCard: (session: RebalancingSession, settings, focusTaskId) =>
      ({
        sessionId: session.id,
        headline:
          (settings.hideDetails ? "hidden" : `${session.tasks.length}`) +
          (focusTaskId ? ` @${focusTaskId}` : ""),
      }) as RebalancingLiveCard,
  });
  return { sync, calls, state };
}

describe("createLiveCardSync", () => {
  it("shows nothing until a session screen is opened", async () => {
    const { sync, calls } = setup();
    await sync.refresh();
    expect(calls).toEqual([]);
  });

  it("shows the followed session and updates it only when the card changes", async () => {
    const { sync, calls, state } = setup();
    await sync.follow("s1");
    await sync.refresh();
    state.sessions = [
      sessionFixture({ id: "s1", tasks: [taskFixture(), taskFixture({ id: "t2" })] }),
    ];
    await sync.refresh();
    expect(calls).toEqual(["show s1 1", "show s1 2"]);
  });

  it("ends the card when the session is completed or removed", async () => {
    const { sync, calls, state } = setup();
    await sync.follow("s1");
    state.sessions = [sessionFixture({ id: "s1", status: "completed" })];
    await sync.refresh();
    state.sessions = [];
    await sync.refresh();
    expect(calls).toEqual(["show s1 1", "end"]);
  });

  it("ends the card when the setting is turned off and does not bring it back on its own", async () => {
    const { sync, calls, state } = setup();
    await sync.follow("s1");
    state.settings = { enabled: false, hideDetails: false };
    await sync.refresh();
    state.settings = { enabled: true, hideDetails: false };
    await sync.refresh();
    expect(calls).toEqual(["show s1 1", "end"]);
  });

  it("re-sends the card when hiding details changes", async () => {
    const { sync, calls, state } = setup();
    await sync.follow("s1");
    state.settings = { enabled: true, hideDetails: true };
    await sync.refresh();
    expect(calls).toEqual(["show s1 1", "show s1 hidden"]);
  });

  it("switches to another session's card when its screen is opened", async () => {
    const { sync, calls } = setup({
      sessions: [sessionFixture({ id: "s1", tasks: [] }), sessionFixture({ id: "s2", tasks: [] })],
    });
    await sync.follow("s1");
    await sync.follow("s2");
    expect(calls).toEqual(["show s1 0", "show s2 0"]);
  });

  it("adopts a card left from the last launch and refreshes it once", async () => {
    const { sync, calls } = setup({ current: "s1" });
    await sync.adopt();
    await sync.refresh();
    expect(calls).toEqual(["show s1 1"]);
  });

  it("ends an adopted card whose session is gone", async () => {
    const { sync, calls } = setup({ sessions: [], current: "old" });
    await sync.adopt();
    expect(calls).toEqual(["end"]);
  });

  it("moves the card to the trade picked in the app's steps", async () => {
    const { sync, calls } = setup();
    await sync.follow("s1");
    await sync.focus("s1", "t2");
    await sync.focus("other", "x");
    await sync.focus("s1", null);
    expect(calls).toEqual(["show s1 1", "show s1 1 @t2", "show s1 1"]);
  });

  it("starts from the recommended trade when another session's screen is opened", async () => {
    const { sync, calls } = setup({
      sessions: [sessionFixture({ id: "s1", tasks: [] }), sessionFixture({ id: "s2", tasks: [] })],
    });
    await sync.follow("s1");
    await sync.focus("s1", "t1");
    await sync.follow("s2");
    expect(calls).toEqual(["show s1 0", "show s1 0 @t1", "show s2 0"]);
  });

  it("closes the card on stop (sign out)", async () => {
    const { sync, calls } = setup();
    await sync.follow("s1");
    await sync.stop();
    await sync.refresh();
    expect(calls).toEqual(["show s1 1", "end"]);
  });

  it("keeps going after a native call fails", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    let fail = true;
    const show = vi.fn(async () => {
      if (fail) throw new Error("background");
    });
    const failing = createLiveCardSync({
      plugin: {
        status: async () => ({ supported: true, enabled: true }),
        show,
        end: async () => {},
        current: async () => ({}),
      },
      channelName: () => "",
      sessions: () => [sessionFixture({ id: "s1" })],
      settings: () => ({ enabled: true, hideDetails: false }),
      buildCard: (s) => ({ sessionId: s.id }) as RebalancingLiveCard,
    });
    await failing.follow("s1");
    fail = false;
    await failing.refresh();
    expect(show).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });
});
