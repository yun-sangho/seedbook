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
      render(<DevScenarioSelect value={DEV_DEFAULT_SCENARIO} onChange={onChange} />);
    });

    const select = screen.getByRole("combobox", { name: "시나리오" });
    expect(screen.getByRole("option", { name: "막 가입 (약관 동의 전)" })).toBeInTheDocument();
    fireEvent.change(select, { target: { value: "new-user" } });
    expect(onChange).toHaveBeenCalledWith("new-user");
  });

  it("shows nothing when the list cannot be loaded (signs in as the default user)", async () => {
    mockApiFetch.mockRejectedValue(new TypeError("Failed to fetch"));
    await act(async () => {
      render(<DevScenarioSelect value={DEV_DEFAULT_SCENARIO} onChange={() => {}} />);
    });

    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });
});
