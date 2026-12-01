import { HeaderActionSlotContext } from "@mobile/components/mobile/header-action";
import {
  __resetAccountForTests,
  accountStorage,
  activateAccount,
} from "@mobile/lib/account-storage";
import { STORAGE_MODE_KEY } from "@mobile/lib/storage-mode";
import type { InboxNotification } from "@seedbook/domain/notifications";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useNotificationInboxStore } from "../stores/notification-inbox-store";
import { NotificationInbox } from "./notification-inbox";

const { push, opened } = vi.hoisted(() => ({ push: vi.fn(), opened: [] as unknown[] }));
vi.mock("@stackflow/react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@stackflow/react")>()),
  useFlow: () => ({ push }),
}));
vi.mock("./notification-runner", () => ({
  openNotification: (tap: unknown) => opened.push(tap),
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

const notice: InboxNotification = {
  key: "notice:n1",
  kind: "notice",
  title: "씨드북 새 소식",
  body: "알림함에서 공지를 볼 수 있어요.\n저장 위치와 상관없이 보여요.",
  portfolioId: null,
  rebalancingId: null,
  url: "https://seedbook.boogie.ing/terms",
  createdAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
  read: false,
};

let inbox: { items: InboxNotification[]; unread: number };
const posts: unknown[] = [];

beforeEach(async () => {
  __resetAccountForTests();
  await activateAccount("u-1");
  accountStorage.setItem(STORAGE_MODE_KEY, "cloud");
  useNotificationInboxStore.setState({ items: [], unread: 0, status: "idle" });
  inbox = { items: [drift, goal], unread: 1 };
  posts.length = 0;
  opened.length = 0;
  push.mockReset();
  vi.stubGlobal("fetch", async (_url: string, init?: RequestInit) => {
    if ((init?.method ?? "GET") === "GET") return Response.json(inbox);
    posts.push(JSON.parse(String(init?.body)));
    return Response.json({ ok: true });
  });
});
afterEach(() => vi.unstubAllGlobals());

async function renderInbox() {
  const slot = document.createElement("div");
  document.body.append(slot);
  await act(async () => {
    render(
      <HeaderActionSlotContext.Provider value={slot}>
        <NotificationInbox />
      </HeaderActionSlotContext.Provider>
    );
  });
}

describe("NotificationInbox", () => {
  it("lists the alerts newest first with their time", async () => {
    await renderInbox();

    const rows = screen.getAllByRole("listitem");
    expect(rows).toHaveLength(2);
    expect(rows[0]?.textContent).toContain("포트폴리오가 기준을 벗어난 지 7일째예요.");
    expect(rows[0]?.textContent).toContain("2시간 전");
    expect(screen.getAllByLabelText("읽지 않음")).toHaveLength(1);
  });

  it("marks an alert read and opens its screen when tapped", async () => {
    await renderInbox();

    await act(async () => {
      fireEvent.click(screen.getByText("포트폴리오가 기준을 벗어난 지 7일째예요."));
    });

    expect(opened).toEqual([{ kind: "drift", portfolioId: "p1", rebalancingId: undefined }]);
    expect(posts).toEqual([{ keys: [drift.key] }]);
    expect(screen.queryAllByLabelText("읽지 않음")).toHaveLength(0);
  });

  it("marks everything read", async () => {
    await renderInbox();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "모두 읽음" }));
    });

    expect(posts).toEqual([{ all: true }]);
    expect(screen.queryByRole("button", { name: "모두 읽음" })).toBeNull();
  });

  it("opens notification settings from the gear", async () => {
    await renderInbox();

    fireEvent.click(screen.getByRole("button", { name: "알림 설정" }));

    expect(push).toHaveBeenCalledWith("Notifications", {});
  });

  it("says so when nothing has come yet", async () => {
    inbox = { items: [], unread: 0 };
    await renderInbox();

    expect(screen.getByText("아직 받은 알림이 없어요")).toBeTruthy();
  });

  it("shows notices to local-mode users with a note that asset alerts need cloud saving", async () => {
    accountStorage.setItem(STORAGE_MODE_KEY, "local");
    inbox = { items: [notice], unread: 1 };
    await renderInbox();

    expect(screen.getByText(/클라우드에 저장할 때 받을 수 있어요/)).toBeTruthy();
    const rows = screen.getAllByRole("listitem");
    expect(rows).toHaveLength(1);
    expect(rows[0]?.textContent).toContain("공지");
  });

  it("tells local-mode users with no notices that news will gather here", async () => {
    accountStorage.setItem(STORAGE_MODE_KEY, "local");
    inbox = { items: [], unread: 0 };
    await renderInbox();

    expect(screen.getByText("새 소식이 있으면 여기에 모여요.")).toBeTruthy();
  });

  it("marks a notice read and opens its link in the browser instead of an app screen", async () => {
    const openWindow = vi.fn();
    vi.stubGlobal("open", openWindow);
    inbox = { items: [notice], unread: 1 };
    await renderInbox();

    await act(async () => {
      fireEvent.click(screen.getByText(notice.title));
    });

    expect(posts).toEqual([{ keys: [notice.key] }]);
    expect(openWindow).toHaveBeenCalledWith(notice.url, "_blank", "noopener,noreferrer");
    expect(opened).toEqual([]);
  });

  it("only marks a notice without a link read", async () => {
    const openWindow = vi.fn();
    vi.stubGlobal("open", openWindow);
    inbox = { items: [{ ...notice, url: null }], unread: 1 };
    await renderInbox();

    await act(async () => {
      fireEvent.click(screen.getByText(notice.title));
    });

    expect(posts).toEqual([{ keys: [notice.key] }]);
    expect(openWindow).not.toHaveBeenCalled();
    expect(opened).toEqual([]);
  });
});
