import { createNativeDeviceStorage, reloadApp } from "@mobile/lib/device-storage";
import { createNodeSqliteDriver } from "@mobile/lib/native/device-db/testing/node-sqlite-driver";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DeviceStorageGate } from "./device-storage-gate";

vi.mock("@mobile/lib/device-storage", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@mobile/lib/device-storage")>()),
  reloadApp: vi.fn(async () => undefined),
}));

beforeEach(() => {
  vi.mocked(reloadApp).mockClear();
});

const failingStorage = () =>
  createNativeDeviceStorage(async () => {
    throw new Error("database is locked");
  }, window.localStorage);

describe("DeviceStorageGate", () => {
  it("shows an error instead of the app when the device database cannot be opened", async () => {
    render(
      <DeviceStorageGate storage={failingStorage()}>
        <p>앱</p>
      </DeviceStorageGate>
    );

    expect(await screen.findByText("데이터를 열지 못했어요")).toBeInTheDocument();
    expect(screen.queryByText("앱")).toBeNull();
  });

  it("restarts the app through reloadApp when the user retries", async () => {
    render(
      <DeviceStorageGate storage={failingStorage()}>
        <p>앱</p>
      </DeviceStorageGate>
    );

    fireEvent.click(await screen.findByRole("button", { name: "다시 시도" }));

    expect(reloadApp).toHaveBeenCalledTimes(1);
  });

  it("renders the app once the device database is open", async () => {
    const storage = createNativeDeviceStorage(
      async () => createNodeSqliteDriver(),
      window.localStorage
    );
    render(
      <DeviceStorageGate storage={storage}>
        <p>앱</p>
      </DeviceStorageGate>
    );
    await storage.whenReady();

    expect(await screen.findByText("앱")).toBeInTheDocument();
    expect(screen.queryByText("데이터를 열지 못했어요")).toBeNull();
  });
});
