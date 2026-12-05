import { createRef } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { GardenSheet } from "./garden-sheet";

beforeAll(() => {
  // jsdom 에는 포인터 캡처가 없다.
  HTMLElement.prototype.setPointerCapture ??= () => {};
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function renderSheet(onRowClick: () => void = () => {}, onHeaderAction: () => void = () => {}) {
  const areaRef = createRef<HTMLDivElement>();
  render(
    <div ref={areaRef}>
      <GardenSheet
        areaRef={areaRef}
        header={
          <div>
            <p>총 평가금액</p>
            <button type="button" data-sheet-action="" onClick={onHeaderAction}>
              자세히
            </button>
          </div>
        }
      >
        <button type="button" onClick={onRowClick}>
          포트폴리오 행
        </button>
      </GardenSheet>
    </div>
  );
  const button = screen.getByRole("button", { name: /^목록 / });
  const handle = button.querySelector("span")!;
  return { button, handle };
}

describe("GardenSheet", () => {
  it("draws the handle with the SEED bottom sheet handle recipe", () => {
    const { handle } = renderSheet();

    expect(handle).toHaveClass("seed-bottom-sheet-handle__root");
  });

  it("uses the SEED floating layer background like other bottom sheets", () => {
    renderSheet();

    expect(screen.getByRole("region", { name: "정원 목록" })).toHaveClass("bg-bg-layer-floating");
  });

  it("marks the handle active while the header is pressed", () => {
    const { button, handle } = renderSheet();

    fireEvent.pointerDown(button, { pointerId: 1, clientY: 100 });
    expect(handle).toHaveAttribute("data-active");

    fireEvent.pointerUp(button, { pointerId: 1, clientY: 100 });
    expect(handle).not.toHaveAttribute("data-active");
  });

  // 폰 WebView 는 탭이 끝난 뒤 클릭을 그 좌표에 다시 보낸다 — 그새 시트가 올라와 그 자리의 행이 눌리던 문제.
  it("swallows the click that follows a header tap so it does not open a row under the finger", () => {
    vi.useFakeTimers();
    const onRowClick = vi.fn();
    renderSheet(onRowClick);
    const header = screen.getByText("총 평가금액");

    fireEvent.pointerDown(header, { pointerId: 1, clientY: 500 });
    fireEvent.pointerUp(header, { pointerId: 1, clientY: 500 });
    fireEvent.click(screen.getByRole("button", { name: "포트폴리오 행" }));

    expect(onRowClick).not.toHaveBeenCalled();
  });

  it("still swallows the late click when the browser first clicks the header itself", () => {
    vi.useFakeTimers();
    const onRowClick = vi.fn();
    renderSheet(onRowClick);
    const header = screen.getByText("총 평가금액");

    fireEvent.pointerDown(header, { pointerId: 1, clientY: 500 });
    fireEvent.pointerUp(header, { pointerId: 1, clientY: 500 });
    fireEvent.click(header);
    vi.advanceTimersByTime(200);
    fireEvent.click(screen.getByRole("button", { name: "포트폴리오 행" }));

    expect(onRowClick).not.toHaveBeenCalled();
  });

  it("lets later clicks through once the tap has settled", () => {
    vi.useFakeTimers();
    const onRowClick = vi.fn();
    renderSheet(onRowClick);
    const header = screen.getByText("총 평가금액");

    fireEvent.pointerDown(header, { pointerId: 1, clientY: 500 });
    fireEvent.pointerUp(header, { pointerId: 1, clientY: 500 });
    vi.advanceTimersByTime(1000);
    fireEvent.click(screen.getByRole("button", { name: "포트폴리오 행" }));

    expect(onRowClick).toHaveBeenCalledTimes(1);
  });

  it("lets a header action button work without changing the sheet height", () => {
    vi.useFakeTimers();
    // 정원 영역 높이 800 — 처음(중간) 높이와 전체 높이가 다르다.
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(800);
    const onHeaderAction = vi.fn();
    renderSheet(() => {}, onHeaderAction);
    const action = screen.getByRole("button", { name: "자세히" });
    const height = screen.getByRole("region", { name: "정원 목록" }).style.height;

    fireEvent.pointerDown(action, { pointerId: 1, clientY: 500 });
    fireEvent.pointerUp(action, { pointerId: 1, clientY: 500 });
    fireEvent.click(action);

    expect(onHeaderAction).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("region", { name: "정원 목록" }).style.height).toBe(height);
  });

  it("still changes the height when the rest of the header is tapped", () => {
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(800);
    renderSheet();
    const region = screen.getByRole("region", { name: "정원 목록" });
    const height = region.style.height;
    const header = screen.getByText("총 평가금액");

    fireEvent.pointerDown(header, { pointerId: 1, clientY: 500 });
    fireEvent.pointerUp(header, { pointerId: 1, clientY: 500 });

    expect(region.style.height).not.toBe(height);
  });
});
