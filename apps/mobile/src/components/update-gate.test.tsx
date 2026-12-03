import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { UpdateGate, UpdateRequiredScreen } from "./update-gate";

const liveUpdate = {
  markReady: vi.fn(async () => {}),
  check: vi.fn(async () => "none" as const),
};
vi.mock("@mobile/lib/native/live-update", () => ({
  getLiveUpdate: async () => liveUpdate,
}));

beforeEach(() => {
  liveUpdate.markReady.mockClear();
  liveUpdate.check.mockClear();
});

function fakeLauncher() {
  return { open: vi.fn(async () => undefined), openOnLaunch: vi.fn(async () => undefined) };
}

describe("UpdateGate", () => {
  it("renders the app in a browser without checking for updates", () => {
    render(
      <UpdateGate>
        <p>앱</p>
      </UpdateGate>
    );

    expect(screen.getByText("앱")).toBeInTheDocument();
  });
});

describe("UpdateRequiredScreen", () => {
  it("tells the user the app must be updated to keep using it", () => {
    render(<UpdateRequiredScreen launcher={fakeLauncher()} />);

    expect(
      screen.getByRole("heading", { name: "앱을 업데이트해야 계속 쓸 수 있어요" })
    ).toBeInTheDocument();
  });

  it("opens the store once as soon as it shows", () => {
    const launcher = fakeLauncher();

    render(<UpdateRequiredScreen launcher={launcher} />);

    expect(launcher.openOnLaunch).toHaveBeenCalledTimes(1);
    expect(launcher.open).not.toHaveBeenCalled();
  });

  it("opens the store again when the user taps the update button", () => {
    const launcher = fakeLauncher();
    render(<UpdateRequiredScreen launcher={launcher} />);

    fireEvent.click(screen.getByRole("button", { name: "스토어에서 업데이트" }));

    expect(launcher.open).toHaveBeenCalledTimes(1);
  });

  it("keeps checking for app bundles so a bundle update can still unblock the app", async () => {
    await act(async () => {
      render(<UpdateRequiredScreen launcher={fakeLauncher()} />);
    });

    expect(liveUpdate.markReady).toHaveBeenCalledTimes(1);
    expect(liveUpdate.check).toHaveBeenCalledTimes(1);
  });
});
