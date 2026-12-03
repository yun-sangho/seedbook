import { act, render, screen } from "@testing-library/react";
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
  it("links to the store when the address is known", () => {
    render(<UpdateRequiredScreen storeUrl="https://play.google.com/store/apps/details?id=x" />);

    expect(screen.getByRole("link", { name: "업데이트하기" })).toHaveAttribute(
      "href",
      "https://play.google.com/store/apps/details?id=x"
    );
  });

  it("still explains the update when the store address is not known yet", () => {
    render(<UpdateRequiredScreen storeUrl={null} />);

    expect(screen.getByRole("heading", { name: "업데이트가 필요해요" })).toBeInTheDocument();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("keeps checking for app bundles so a bundle update can still unblock the app", async () => {
    await act(async () => {
      render(<UpdateRequiredScreen storeUrl={null} />);
    });

    expect(liveUpdate.markReady).toHaveBeenCalledTimes(1);
    expect(liveUpdate.check).toHaveBeenCalledTimes(1);
  });
});
