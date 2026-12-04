import { BottomActionSlotContext } from "@mobile/components/mobile/bottom-action";
import { __resetAccountForTests, activateAccount } from "@mobile/lib/account-storage";
import type { InboxNotification } from "@seedbook/domain/notifications";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useNotificationInboxStore } from "../stores/notification-inbox-store";
import { NotificationInboxDelete } from "./notification-inbox-delete";

const { pop } = vi.hoisted(() => ({ pop: vi.fn() }));
vi.mock("@stackflow/react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@stackflow/react")>()),
  useFlow: () => ({ pop }),
}));

const drift: InboxNotification = {
  key: "drift:p1:2026-11-20:7",
  kind: "drift",
  title: "몽글이",
  body: "포트폴리오가 기준을 벗어난 지 7일째예요.",
  portfolioId: "p1",
  rebalancingId: null,
  url: null,
  createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
  read: false,
};
const goal: InboxNotification = {
  ...drift,
  key: "goal:p1:1:0",
  kind: "goal",
  body: "평가금액이 목표 100만원에 닿았어요.",
  read: true,
};

let inbox: { items: InboxNotification[]; unread: number };
const posts: { url: string; body: unknown }[] = [];

beforeEach(async () => {
  __resetAccountForTests();
  await activateAccount("u-1");
  useNotificationInboxStore.setState({
    items: [],
    unread: 0,
    hasMore: false,
    status: "idle",
    more: "idle",
  });
  inbox = { items: [drift, goal], unread: 1 };
  posts.length = 0;
  pop.mockReset();
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    if ((init?.method ?? "GET") === "GET") return Response.json(inbox);
    posts.push({ url, body: JSON.parse(String(init?.body)) });
    return Response.json({ ok: true });
  });
});
afterEach(() => vi.unstubAllGlobals());

async function renderDelete() {
  const bottom = document.createElement("div");
  document.body.append(bottom);
  await act(async () => {
    render(
      <BottomActionSlotContext.Provider value={bottom}>
        <NotificationInboxDelete />
      </BottomActionSlotContext.Provider>
    );
  });
}

describe("NotificationInboxDelete", () => {
  it("loads the inbox when opened directly and lists each alert with a checkbox", async () => {
    await renderDelete();

    expect(screen.getAllByRole("checkbox")).toHaveLength(2);
    expect(screen.getByRole("button", { name: "지우기" }).hasAttribute("disabled")).toBe(true);
  });

  it("hides the chosen alerts", async () => {
    await renderDelete();

    fireEvent.click(screen.getByRole("checkbox", { name: /7일째예요/ }));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "1개 지우기" }));
    });

    expect(posts).toEqual([{ url: "/api/me/notifications/hide", body: { keys: [drift.key] } }]);
    expect(screen.getAllByRole("checkbox")).toHaveLength(1);
    expect(pop).not.toHaveBeenCalled();
  });

  it("asks before hiding everything, then goes back to the inbox", async () => {
    await renderDelete();

    fireEvent.click(screen.getByRole("button", { name: "모두 지우기" }));
    const dialog = await screen.findByRole("alertdialog");
    expect(posts).toEqual([]);
    await act(async () => {
      fireEvent.click(within(dialog).getByRole("button", { name: "지우기" }));
    });

    expect(posts).toEqual([{ url: "/api/me/notifications/hide", body: { all: true } }]);
    expect(pop).toHaveBeenCalled();
  });

  it("keeps everything when hiding all is cancelled", async () => {
    await renderDelete();

    fireEvent.click(screen.getByRole("button", { name: "모두 지우기" }));
    const dialog = await screen.findByRole("alertdialog");
    await act(async () => {
      fireEvent.click(within(dialog).getByRole("button", { name: "취소" }));
    });

    expect(posts).toEqual([]);
    expect(screen.getAllByRole("checkbox")).toHaveLength(2);
  });
});
