import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ErrorBoundary } from "./error-boundary";

const reloadApp = vi.fn(async () => {});
vi.mock("@mobile/lib/device-storage", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@mobile/lib/device-storage")>()),
  reloadApp: () => reloadApp(),
}));

function Broken(): never {
  throw new Error("render failed");
}

beforeEach(() => {
  reloadApp.mockClear();
  // React 가 잡은 렌더 오류를 콘솔에 남긴다 — 테스트 출력만 조용히 한다.
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe("ErrorBoundary", () => {
  it("renders its children when nothing throws", () => {
    render(
      <ErrorBoundary scope="screen">
        <p>화면 내용</p>
      </ErrorBoundary>
    );
    expect(screen.getByText("화면 내용")).toBeInTheDocument();
  });

  it.each(["app", "screen"] as const)(
    "shows the error screen instead of a blank page (%s)",
    (scope) => {
      render(
        <ErrorBoundary scope={scope}>
          <Broken />
        </ErrorBoundary>
      );
      expect(screen.getByText("화면을 보여 주지 못했어요")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "다시 시도" })).toBeInTheDocument();
    }
  );

  it("restarts the app through reloadApp when retrying", () => {
    render(
      <ErrorBoundary scope="app">
        <Broken />
      </ErrorBoundary>
    );
    fireEvent.click(screen.getByRole("button", { name: "다시 시도" }));
    expect(reloadApp).toHaveBeenCalledTimes(1);
  });

  it("keeps the rest of the app when only a screen fails", () => {
    render(
      <>
        <nav>탭 막대</nav>
        <ErrorBoundary scope="screen">
          <Broken />
        </ErrorBoundary>
      </>
    );
    expect(screen.getByText("탭 막대")).toBeInTheDocument();
    expect(screen.getByText("화면을 보여 주지 못했어요")).toBeInTheDocument();
  });

  it("logs the error with its scope", () => {
    render(
      <ErrorBoundary scope="screen">
        <Broken />
      </ErrorBoundary>
    );
    expect(console.error).toHaveBeenCalledWith(
      "[error-boundary] screen",
      expect.objectContaining({ message: "render failed" }),
      expect.anything()
    );
  });
});
