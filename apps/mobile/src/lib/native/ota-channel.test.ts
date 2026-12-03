import { beforeEach, describe, expect, it, vi } from "vitest";
import type { LiveUpdate } from "./live-update";
import {
  __resetOtaChannelForTests,
  loadOtaChannel,
  otaChannel,
  switchOtaChannel,
} from "./ota-channel";

let liveUpdate: LiveUpdate | null = null;
vi.mock("./live-update", () => ({
  getLiveUpdate: async () => liveUpdate,
}));

function fakeLiveUpdate(channel: "production" | "beta" | null) {
  let current = channel;
  return {
    markReady: vi.fn(async () => {}),
    channel: vi.fn(async () => current),
    check: vi.fn(async () => "none" as const),
    setChannel: vi.fn(async (next: "production" | "beta") => {
      current = next;
    }),
  };
}

beforeEach(() => {
  __resetOtaChannelForTests();
  liveUpdate = null;
});

describe("ota channel", () => {
  it("stays empty without OTA (web, old binaries)", async () => {
    await loadOtaChannel();

    expect(otaChannel()).toBeNull();
  });

  it("stays empty when the binary has no channel", async () => {
    liveUpdate = fakeLiveUpdate(null) as unknown as LiveUpdate;

    await loadOtaChannel();

    expect(otaChannel()).toBeNull();
  });

  it("reads the channel the plugin remembers", async () => {
    liveUpdate = fakeLiveUpdate("beta") as unknown as LiveUpdate;

    await loadOtaChannel();

    expect(otaChannel()).toBe("beta");
  });

  it("switches the channel and checks for a bundle of that channel", async () => {
    const fake = fakeLiveUpdate("production");
    liveUpdate = fake as unknown as LiveUpdate;
    await loadOtaChannel();

    const switched = await switchOtaChannel("beta");

    expect(switched).toBe(true);
    expect(otaChannel()).toBe("beta");
    expect(fake.setChannel).toHaveBeenCalledWith("beta");
    expect(fake.check).toHaveBeenCalledTimes(1);
  });

  it("keeps the channel when the plugin fails to switch", async () => {
    const fake = fakeLiveUpdate("production");
    fake.setChannel.mockRejectedValueOnce(new Error("native error"));
    liveUpdate = fake as unknown as LiveUpdate;
    await loadOtaChannel();

    const switched = await switchOtaChannel("beta");

    expect(switched).toBe(false);
    expect(otaChannel()).toBe("production");
    expect(fake.check).not.toHaveBeenCalled();
  });

  it("does nothing before OTA is found", async () => {
    expect(await switchOtaChannel("beta")).toBe(false);
    expect(otaChannel()).toBeNull();
  });
});
