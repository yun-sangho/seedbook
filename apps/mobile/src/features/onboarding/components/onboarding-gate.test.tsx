import { RecordSyncRunner } from "@mobile/components/record-sync-runner";
import { usePortfolioStore } from "@mobile/features/portfolio/stores/portfolio-store";
import {
  __resetAccountForTests,
  accountStorage,
  activateAccount,
} from "@mobile/lib/account-storage";
import { signUpAvatarFor } from "@mobile/lib/seed-identity/coin-avatar";
import { seedAvatarId } from "@seedbook/domain/seed-identity/seed-avatar";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ONBOARDING_PROGRESS_KEY } from "../utils/onboarding-flow";
import { OnboardingGate } from "./onboarding-gate";

const { updateUser, session, reloadApp } = vi.hoisted(() => ({
  updateUser: vi.fn(),
  reloadApp: vi.fn(),
  session: { user: { id: "u-1", name: "사용자", image: null as string | null } },
}));
vi.mock("@mobile/lib/auth-client", () => ({
  authClient: { updateUser },
  useSession: () => ({ data: session, isPending: false }),
}));
vi.mock("@mobile/lib/device-storage", async (original) => ({
  ...(await original<typeof import("@mobile/lib/device-storage")>()),
  reloadApp,
}));
vi.mock("@mobile/lib/storage-migration", () => ({
  uploadAllToCloud: vi.fn(async () => undefined),
  downloadAllFromCloud: vi.fn(async () => undefined),
}));
// three 는 jsdom 에서 그릴 수 없다.
vi.mock("@mobile/features/garden/components/garden-canvas", () => ({
  GardenCanvas: () => <div data-testid="garden" />,
}));

const puts: unknown[] = [];
const gets: string[] = [];
let status: () => Response;
const server = (chosen: boolean, inUse: boolean) => () =>
  Response.json({ storageMode: "local", chosen, inUse });

beforeEach(async () => {
  localStorage.clear();
  __resetAccountForTests();
  await activateAccount("u-1");
  usePortfolioStore.setState({ portfolios: [] });
  puts.length = 0;
  gets.length = 0;
  status = server(false, false);
  session.user.image = null;
  updateUser.mockReset().mockResolvedValue({ data: {} });
  reloadApp.mockReset();
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    if ((init?.method ?? "GET") === "GET") {
      gets.push(String(url));
      if (String(url).startsWith("/api/sync/v2/pull")) {
        return Response.json({
          protocol: 2,
          records: [],
          cursor: "c",
          hasMore: false,
          reset: false,
        });
      }
      return status();
    }
    puts.push(JSON.parse(String(init?.body)));
    return Response.json({ ok: true });
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

async function open() {
  await act(async () => {
    render(
      <OnboardingGate>
        <div>앱 콘텐츠</div>
      </OnboardingGate>
    );
  });
}
const app = () => screen.queryByText("앱 콘텐츠");
const heading = () => screen.getByRole("heading", { level: 1 }).textContent;
const click = async (name: string | RegExp) => {
  await act(async () => fireEvent.click(screen.getByRole("button", { name })));
};
const portfolios = () => usePortfolioStore.getState().portfolios;

describe("OnboardingGate", () => {
  describe("existing users never see the onboarding again", () => {
    it("opens the app when storage was already chosen", async () => {
      session.user.image = "seed:sprout-2-mint";
      status = server(true, true);
      await open();
      expect(app()).toBeInTheDocument();
    });

    it("only asks for storage when an existing user has not chosen yet", async () => {
      session.user.image = "seed:sprout-2-mint";
      status = server(false, true);
      await open();
      expect(heading()).toBe("저장 방식을 확인해 주세요");
    });

    it("forgets leftover onboarding progress", async () => {
      accountStorage.setItem(ONBOARDING_PROGRESS_KEY, '{"step":"storage","portfolioId":null}');
      status = server(true, true);
      await open();
      expect(accountStorage.getItem(ONBOARDING_PROGRESS_KEY)).toBeNull();
    });
  });

  describe("new user", () => {
    it("starts with the nickname", async () => {
      await open();
      expect(heading()).toBe("어떻게 불러 드릴까요?");
      expect(app()).toBeNull();
    });

    it("previews the profile as the app shows it, with a coin avatar — not a pot", async () => {
      await open();
      const preview = screen.getByRole("figure", { name: "프로필 미리보기" });
      expect(within(preview).queryByText("앱에서 이렇게 보여요")).toBeNull();
      expect(screen.queryByText(/앱에서 보이는 이름이에요/)).toBeNull();
      const nickname = (screen.getByRole("textbox", { name: /닉네임/ }) as HTMLInputElement).value;
      expect(preview).toHaveTextContent(nickname);
      expect(within(preview).getByRole("img", { name: /동 동전/ })).toBeInTheDocument();
      expect(screen.queryByTestId("garden")).toBeNull();
      await click("다음");
      expect(updateUser).toHaveBeenCalledWith({
        name: nickname,
        image: expect.stringMatching(/^seed:(seed|sprout)-/),
      });
    });

    it("shows no progress bar — there are only two screens", async () => {
      await open();
      expect(screen.queryByRole("progressbar")).toBeNull();
      await click("다음");
      expect(heading()).toBe("어디에 저장할까요?");
      expect(screen.queryByRole("progressbar")).toBeNull();
    });

    it("picks the first profile coin from the nickname and saves that one", async () => {
      await open();
      const field = screen.getByRole("textbox", { name: /닉네임/ });
      const coinFor = async (name: string) => {
        fireEvent.change(field, { target: { value: name } });
        return within(screen.getByRole("figure", { name: "프로필 미리보기" }))
          .getByRole("img")
          .getAttribute("aria-label");
      };
      const names = [
        "꾸준한 데이지",
        "느긋한 단풍잎",
        "부지런한 대나무",
        "상냥한 클로버",
        "말랑한 열매",
        "새싹",
      ];
      const coins = new Set<string | null>();
      for (const name of names) coins.add(await coinFor(name));
      expect(coins.size).toBeGreaterThan(1);

      const name = "느긋한 단풍잎";
      expect(await coinFor(name)).toBe(await coinFor(name));
      await click("다음");
      expect(updateUser).toHaveBeenCalledWith({
        name,
        image: `seed:${seedAvatarId(signUpAvatarFor(name))}`,
      });
    });

    it("asks where to save right after the nickname", async () => {
      await open();
      await click("다음");
      expect(updateUser).toHaveBeenCalledWith({
        name: expect.any(String),
        image: expect.stringMatching(/^seed:/),
      });
      expect(heading()).toBe("어디에 저장할까요?");
    });

    it("has no skip on the nickname — it starts filled with a suggested one", async () => {
      await open();
      expect((screen.getByRole("textbox", { name: /닉네임/ }) as HTMLInputElement).value).not.toBe(
        ""
      );
      expect(screen.queryByRole("button", { name: /나중에/ })).toBeNull();
    });

    it("lays out both ways line by line without pro/con marks, and that it can be changed later", async () => {
      session.user.image = "seed:sprout-2-mint";
      await open();
      const points = (mode: RegExp) =>
        within(screen.getByRole("radio", { name: mode }).closest("label") ?? document.body)
          .getAllByRole("listitem")
          .map((item) => item.textContent);
      expect(points(/이 기기에만 저장/)).toEqual([
        "자산 정보가 이 기기 밖으로 나가지 않아요",
        "내 다른 기기에서는 볼 수 없어요",
        "기기를 이동하면 직접 자산 파일을 옮겨야 해요",
      ]);
      expect(points(/클라우드에 저장/)).toEqual([
        "자산 정보가 씨드북 서버에 저장돼요",
        "내 다른 기기에서도 볼 수 있어요",
        "기기를 바꾸거나 앱을 지워도 남아요",
        "앱을 열지 않아도 평일마다 계좌 금액을 기록해요",
      ]);
      expect(screen.queryByText(/장점|단점/)).toBeNull();
      expect(screen.getByText("저장 방식은 언제든 설정에서 바꿀 수 있어요.")).toBeInTheDocument();
      expect(screen.queryByText(/신상 정보/)).toBeNull();
    });

    it("tells about cloud notifications only where notifications can arrive", async () => {
      session.user.image = "seed:sprout-2-mint";
      // biome-ignore lint/suspicious/noDocumentCookie: 알림을 받을 수 있는 곳(dev 알림 흉내)으로 만든다
      document.cookie = "seedbook.devNotifications=granted; path=/";
      try {
        await open();
        const cloud = within(
          screen.getByRole("radio", { name: /클라우드에 저장/ }).closest("label") ?? document.body
        );
        expect(
          cloud.getByText("목표를 이루거나 비중이 기준을 벗어나면 알림을 보내요")
        ).toBeInTheDocument();
      } finally {
        // biome-ignore lint/suspicious/noDocumentCookie: 위에서 둔 쿠키를 지운다
        document.cookie = "seedbook.devNotifications=; path=/; max-age=0";
      }
    });

    it("opens an empty home after choosing cloud", async () => {
      session.user.image = "seed:sprout-2-mint";
      await open();
      fireEvent.click(screen.getByRole("radio", { name: /클라우드에 저장/ }));
      await click("시작하기");
      expect(puts).toEqual([{ storageMode: "cloud", onlyIfUnchosen: true }]);
      expect(reloadApp).not.toHaveBeenCalled();
      expect(app()).toBeInTheDocument();
      expect(window.location.pathname).toBe("/home");
      expect(portfolios()).toEqual([]);
    });

    it("starts syncing with the cloud once home opens after choosing cloud", async () => {
      session.user.image = "seed:sprout-2-mint";
      await act(async () => {
        render(
          <OnboardingGate>
            <RecordSyncRunner />
          </OnboardingGate>
        );
      });
      fireEvent.click(screen.getByRole("radio", { name: /클라우드에 저장/ }));
      expect(gets.some((url) => url.startsWith("/api/sync/v2/pull"))).toBe(false);
      await click("시작하기");
      await act(async () => {});
      expect(gets.some((url) => url.startsWith("/api/sync/v2/pull"))).toBe(true);
    });

    it("has no skip on where to save — choosing this device opens an empty home", async () => {
      session.user.image = "seed:sprout-2-mint";
      await open();
      expect(screen.queryByRole("button", { name: /나중에/ })).toBeNull();
      fireEvent.click(screen.getByRole("radio", { name: /이 기기에만 저장/ }));
      await click("시작하기");
      expect(puts).toEqual([{ storageMode: "local", onlyIfUnchosen: true }]);
      expect(app()).toBeInTheDocument();
      expect(window.location.pathname).toBe("/home");
      expect(portfolios()).toEqual([]);
    });

    it("forgets progress left by the old onboarding (it made a portfolio first)", async () => {
      session.user.image = "seed:sprout-2-mint";
      accountStorage.setItem(
        ONBOARDING_PROGRESS_KEY,
        JSON.stringify({ step: "seed", portfolioId: "p-1", presetId: null })
      );
      await open();
      expect(heading()).toBe("어디에 저장할까요?");
      expect(accountStorage.getItem(ONBOARDING_PROGRESS_KEY)).toBeNull();
    });
  });
});
