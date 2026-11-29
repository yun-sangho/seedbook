import { __resetAccountForTests, activateAccount } from "@mobile/lib/account-storage";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DevToolsCard } from "./dev-tools-card";

const { reloadApp } = vi.hoisted(() => ({ reloadApp: vi.fn(async () => undefined) }));
vi.mock("@mobile/lib/device-storage", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@mobile/lib/device-storage")>()),
  reloadApp,
}));

beforeEach(async () => {
  __resetAccountForTests();
  await activateAccount("u-1");
  reloadApp.mockClear();
  // biome-ignore lint/suspicious/noDocumentCookie: 테스트가 개발용 흉내 상태를 정한다.
  document.cookie = "seedbook.devNotifications=prompt; path=/";
});
afterEach(() => {
  // biome-ignore lint/suspicious/noDocumentCookie: 테스트가 남긴 개발용 쿠키를 지운다.
  document.cookie = "seedbook.devNotifications=; path=/; max-age=0";
});

describe("DevToolsCard", () => {
  it("picks the pretend notification permission from a radio list", async () => {
    render(<DevToolsCard />);

    const permission = within(screen.getByRole("radiogroup", { name: "알림 권한 흉내" }));
    expect(permission.getAllByRole("radio")).toHaveLength(4);
    expect(permission.getByRole("radio", { name: /아직 정하지 않음/ })).toHaveProperty(
      "checked",
      true
    );

    await act(async () => {
      fireEvent.click(permission.getByRole("radio", { name: /거절/ }));
    });

    expect(document.cookie).toContain("seedbook.devNotifications=denied");
    expect(reloadApp).toHaveBeenCalled();
  });
});
