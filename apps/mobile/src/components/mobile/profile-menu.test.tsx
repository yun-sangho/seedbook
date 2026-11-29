import { useState } from "react";
import { BottomActionSlotContext } from "@mobile/components/mobile/bottom-action";
import { usePortfolioStore } from "@mobile/features/portfolio/stores/portfolio-store";
import { INITIAL_PLANT_PROGRESS } from "@mobile/features/portfolio/types/constants";
import type { PlantStage, PortfolioItem } from "@mobile/features/portfolio/types/types";
import { withProgress } from "@mobile/features/portfolio/utils/goal-progress";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ProfileEditor } from "./profile-menu";

const mockUpdateUser = vi.fn();
let mockImage = "seed:sprout-2-green";
vi.mock("@seed-design/react", (importOriginal) => importOriginal());
vi.mock("@mobile/lib/auth-client", () => ({
  useSession: () => ({
    data: { user: { id: "u-1", name: "푸른 새싹", image: mockImage } },
  }),
  authClient: { updateUser: (body: unknown) => mockUpdateUser(body) },
}));

const STABLE = "11111111-1111-4111-8111-111111111111";

function portfolio(id: string, name: string, growthStage: PlantStage): PortfolioItem {
  const createdAt = "2026-11-01T00:00:00.000Z";
  const base: PortfolioItem = {
    id,
    name,
    color: "#111",
    allocations: [],
    accountIds: [],
    driftMode: "absolute",
    driftThresholdPercent: 5,
    goals: [],
    driftSince: null,
    note: "",
    createdAt,
    updatedAt: createdAt,
  };
  return withProgress(
    base,
    {
      ...INITIAL_PLANT_PROGRESS,
      growthStage,
      goalHistory: Array.from({ length: growthStage }, (_, i) => ({
        amount: (i + 1) * 10_000,
        reachedAt: createdAt,
      })),
      goalAmount: (growthStage + 1) * 10_000,
      // 단계 이름이 종류(나무·고사리)를 따르므로 나무로 고정한다.
      plantKind: "tree",
    },
    createdAt
  );
}

/** 화면(DetailScreen)처럼 하단 고정 슬롯을 두고 그린다 — 저장 버튼이 그 슬롯에 들어간다. */
function EditorScreen({ onSaved }: { onSaved: () => void }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  return (
    <BottomActionSlotContext.Provider value={slot}>
      <ProfileEditor onSaved={onSaved} />
      <div ref={setSlot} />
    </BottomActionSlotContext.Provider>
  );
}

function renderEditor(onSaved: () => void) {
  return render(<EditorScreen onSaved={onSaved} />);
}

async function savedImage(onSaved: ReturnType<typeof vi.fn>) {
  fireEvent.click(screen.getByRole("button", { name: "저장" }));
  await vi.waitFor(() => expect(onSaved).toHaveBeenCalled());
  return mockUpdateUser.mock.calls[0]?.[0].image;
}

describe("ProfileEditor", () => {
  beforeEach(() => {
    mockImage = "seed:sprout-2-green";
    usePortfolioStore.setState({ portfolios: [] });
    mockUpdateUser.mockReset();
    mockUpdateUser.mockResolvedValue({ data: { status: true }, error: null });
  });

  it("starts from the current nickname with saving disabled", () => {
    renderEditor(() => {});

    expect(screen.getByLabelText("닉네임")).toHaveValue("푸른 새싹");
    expect(screen.getByRole("button", { name: "저장" })).toBeDisabled();
  });

  it("shows the profile as a coin, even when there are portfolio plants", () => {
    usePortfolioStore.setState({ portfolios: [portfolio(STABLE, "안정형", 3)] });
    renderEditor(() => {});

    expect(screen.getByRole("img", { name: /동 동전/ })).toBeInTheDocument();
    expect(screen.queryByRole("radio")).toBeNull();
  });

  it("switches to the other coin but keeps the nickname", async () => {
    const onSaved = vi.fn();
    renderEditor(onSaved);
    const before = screen.getByRole("img", { name: /동 동전/ }).getAttribute("aria-label");

    fireEvent.click(screen.getByRole("button", { name: "다른 모양" }));
    expect(screen.getByRole("img", { name: /동 동전/ }).getAttribute("aria-label")).not.toBe(
      before
    );
    fireEvent.click(screen.getByRole("button", { name: "저장" }));

    await vi.waitFor(() => expect(onSaved).toHaveBeenCalled());
    const [body] = mockUpdateUser.mock.calls[0] ?? [];
    expect(body.name).toBe("푸른 새싹");
    expect(body.image).toMatch(/^seed:/);
    expect(body.image).not.toBe("seed:sprout-2-green");
  });

  it("drops a plant picked in the old app when saving", async () => {
    mockImage = `plant:${STABLE}|seed:sprout-2-green`;
    usePortfolioStore.setState({ portfolios: [portfolio(STABLE, "안정형", 3)] });
    const onSaved = vi.fn();
    renderEditor(onSaved);

    fireEvent.change(screen.getByLabelText("닉네임"), { target: { value: "새 이름" } });

    expect(await savedImage(onSaved)).toBe("seed:sprout-2-green");
  });

  it("shows why a banned nickname is not saved", async () => {
    renderEditor(() => {});

    fireEvent.change(screen.getByLabelText("닉네임"), { target: { value: "시드북 관리자" } });
    fireEvent.click(screen.getByRole("button", { name: "저장" }));

    expect(await screen.findByText("쓸 수 없는 단어가 들어 있어요")).toBeInTheDocument();
    expect(mockUpdateUser).not.toHaveBeenCalled();
  });
});
