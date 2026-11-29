import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEV_DEFAULT_SCENARIO, DevScenarioSelect } from "./dev-scenario-select";

// 서버(경계)만 모킹한다.
const mockApiFetch = vi.fn();
vi.mock("@mobile/lib/api-client", () => ({
  apiFetch: (input: string, init?: RequestInit) => mockApiFetch(input, init),
}));

describe("DevScenarioSelect", () => {
  beforeEach(() => {
    mockApiFetch.mockReset();
  });

  it("lists the dev scenarios the server offers and reports the choice", async () => {
    mockApiFetch.mockResolvedValue(
      Response.json({
        scenarios: [
          { name: "dev", label: "기존 dev 사용자", description: "" },
          { name: "new-user", label: "막 가입 (약관 동의 전)", description: "" },
        ],
      })
    );
    const onChange = vi.fn();
    await act(async () => {
      render(
        <DevScenarioSelect
          value={DEV_DEFAULT_SCENARIO}
          onChange={onChange}
          reset={false}
          onResetChange={() => {}}
        />
      );
    });

    const select = screen.getByRole("combobox", { name: "시나리오" });
    expect(screen.getByRole("option", { name: "막 가입 (약관 동의 전)" })).toBeInTheDocument();
    fireEvent.change(select, { target: { value: "new-user" } });
    expect(onChange).toHaveBeenCalledWith("new-user");
  });

  it("offers to start the chosen scenario from its first state, off by default", async () => {
    mockApiFetch.mockResolvedValue(
      Response.json({
        scenarios: [{ name: "new-user", label: "막 가입 (약관 동의 전)", description: "" }],
      })
    );
    const onResetChange = vi.fn();
    await act(async () => {
      render(
        <DevScenarioSelect
          value="new-user"
          onChange={() => {}}
          reset={false}
          onResetChange={onResetChange}
        />
      );
    });

    const checkbox = screen.getByRole("checkbox", { name: "처음 상태로 되돌리고 들어가기" });
    expect(checkbox).not.toBeChecked();
    fireEvent.click(checkbox);
    expect(onResetChange).toHaveBeenCalledWith(true);
  });

  it("shows nothing when the list cannot be loaded (signs in as the default user)", async () => {
    mockApiFetch.mockRejectedValue(new TypeError("Failed to fetch"));
    await act(async () => {
      render(
        <DevScenarioSelect
          value={DEV_DEFAULT_SCENARIO}
          onChange={() => {}}
          reset={false}
          onResetChange={() => {}}
        />
      );
    });

    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  });
});
