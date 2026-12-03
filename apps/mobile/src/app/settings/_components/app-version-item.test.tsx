import { OtaBetaBadge } from "@mobile/components/mobile/ota-beta-badge";
import type { LiveUpdate } from "@mobile/lib/native/live-update";
import { __resetOtaChannelForTests } from "@mobile/lib/native/ota-channel";
import { SnackbarProvider } from "@mobile/seed-design/ui/snackbar";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppVersionItem } from "./app-version-item";

type Channel = "production" | "beta";

const mocks = vi.hoisted(() => ({ liveUpdate: null as unknown }));
vi.mock("@mobile/lib/native/live-update", () => ({
  getLiveUpdate: async () => mocks.liveUpdate as LiveUpdate | null,
}));

/** 웹에는 live-update 플러그인이 없다 — 채널을 기억하는 가짜. */
function fakeLiveUpdate(channel: Channel | null) {
  let current = channel;
  const fake = {
    markReady: vi.fn(async () => {}),
    channel: vi.fn(async () => current),
    check: vi.fn(async () => "none" as const),
    setChannel: vi.fn(async (next: Channel) => {
      current = next;
    }),
  };
  mocks.liveUpdate = fake;
  return fake;
}

async function renderItem() {
  await act(async () => {
    render(
      <SnackbarProvider>
        {/* 앱바의 배지 — 설정에서 바꾸면 같이 바뀌어야 한다. */}
        <div data-testid="app-bar">
          <OtaBetaBadge />
        </div>
        <ul>
          <AppVersionItem />
        </ul>
      </SnackbarProvider>
    );
  });
}

async function tapVersion(times: number) {
  const row = screen.getByRole("button", { name: /버전/ });
  for (let i = 0; i < times; i++) {
    await act(async () => {
      fireEvent.click(row);
    });
  }
}

beforeEach(() => {
  __resetOtaChannelForTests();
  mocks.liveUpdate = null;
});

describe("AppVersionItem", () => {
  it("shows nothing without OTA (web)", async () => {
    await renderItem();

    expect(screen.queryByRole("button", { name: /버전/ })).toBeNull();
    expect(screen.queryByText("베타")).toBeNull();
  });

  it("shows no beta badge on the production channel", async () => {
    fakeLiveUpdate("production");
    await renderItem();

    expect(screen.getByRole("button", { name: /버전/ })).toBeInTheDocument();
    expect(screen.queryByText("베타")).toBeNull();
  });

  it("does nothing before the seventh tap", async () => {
    const fake = fakeLiveUpdate("production");
    await renderItem();

    await tapVersion(6);

    expect(fake.setChannel).not.toHaveBeenCalled();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("switches to beta on the seventh tap, tells the user and shows the badge everywhere", async () => {
    const fake = fakeLiveUpdate("production");
    await renderItem();

    await tapVersion(7);

    expect(fake.setChannel).toHaveBeenCalledWith("beta");
    expect(fake.check).toHaveBeenCalledTimes(1);
    expect(
      await screen.findByText("베타 업데이트를 받아요. 앱을 다시 열면 적용돼요")
    ).toBeInTheDocument();
    // 버전 줄과 앱바에 하나씩.
    expect(screen.getAllByText("베타")).toHaveLength(2);
  });

  it("switches back to production, tells the user and drops the badge", async () => {
    const fake = fakeLiveUpdate("beta");
    await renderItem();
    expect(screen.getAllByText("베타")).toHaveLength(2);

    await tapVersion(7);

    expect(fake.setChannel).toHaveBeenCalledWith("production");
    expect(await screen.findByText("정식 업데이트로 돌아왔어요")).toBeInTheDocument();
    expect(screen.queryByText("베타")).toBeNull();
  });

  it("keeps the channel, badge and silence when switching fails", async () => {
    const fake = fakeLiveUpdate("production");
    fake.setChannel.mockRejectedValueOnce(new Error("native error"));
    await renderItem();

    await tapVersion(7);

    expect(fake.setChannel).toHaveBeenCalledWith("beta");
    expect(fake.check).not.toHaveBeenCalled();
    expect(screen.queryByText("베타 업데이트를 받아요. 앱을 다시 열면 적용돼요")).toBeNull();
    expect(screen.queryByText("베타")).toBeNull();
  });

  it("keeps showing the build", async () => {
    vi.stubEnv("SEEDBOOK_APP_BUILD", "abcdef1234");
    fakeLiveUpdate("beta");
    await renderItem();

    expect(screen.getByText("빌드 abcdef1")).toBeInTheDocument();
    vi.unstubAllEnvs();
  });
});
