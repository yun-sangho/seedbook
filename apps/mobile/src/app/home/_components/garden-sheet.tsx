import {
  type PointerEvent,
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { clampSheetHeight, sheetSnap } from "@mobile/features/garden/utils/sheet-snap";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { bottomSheetHandle } from "@seed-design/css/recipes/bottom-sheet-handle";
import { m } from "@seedbook/domain/copy";

/** 머리만 보일 때 높이 (손잡이 + 총 평가금액·원 단위 금액). */
const PEEK_HEIGHT = 100;
/**
 * 중간 높이 = 영역 절반에서 이만큼 뺀 높이 (px). 처음 열 때 이 높이 — 정원 받침 앞쪽 끝(영역 세로
 * 가운데) 바로 아래에서 시트가 시작한다.
 */
const MIDDLE_GAP = 16;
/** 끄는 것으로 보는 최소 이동 (px). 그보다 작으면 탭 (높이 바꾸기). */
const DRAG_SLOP = 6;
const SNAP_MS = 260;
/**
 * 머리를 탭·끈 뒤 이 시간 안에 오는 클릭은 버린다 (ms). 폰 WebView 는 손을 뗀 뒤 클릭을 그 좌표에 다시 보내는데,
 * 그새 시트가 움직여 손가락 아래에 온 행(포트폴리오)이 눌리곤 했다. 브라우저에 따라 머리에 먼저 클릭이 한 번 더 오므로
 * 하나만 버리지 않고 이 시간 안의 클릭은 모두 버린다.
 */
const GHOST_CLICK_MS = 500;
/** SEED `BottomSheet.Handle` 과 같은 손잡이 막대 (색·크기·누름 색). */
const handleClasses = bottomSheetHandle();

/**
 * 정원 홈의 끌 수 있는 바텀시트. 부모(`position: relative`) 영역의 아래에 붙고, 머리(`header`)를
 * 끌면 처음(중간) / 전체 높이 중 하나에 멈춘다 — 처음 높이보다 아래로는 끌어 내릴 수 없다. 머리를
 * 탭하면 중간 ↔ 전체로 바뀐다 (머리 안 `data-sheet-action` 버튼은 탭하면 제 동작, 끌면 시트를 끈다). 탭·끌기 바로 뒤 따라오는 클릭은 버려 손가락 아래로 온 행이 눌리지 않게 한다.
 * 본문(`children`)은 시트 안에서 스스로 스크롤한다.
 *
 * `collapsed` 가 true 가 되면 머리만 남기고 내려가고, false 로 돌아오면 그 전 높이로 다시 올라온다
 * (식물 포커스). 머리만 남는 높이는 이때만 쓰고, 접힌 동안에는 머리만 / 중간 / 전체로 끌 수 있다. `floating` 은 시트 바로 위에 떠서 시트와 함께 움직인다.
 */
export function GardenSheet({
  areaRef,
  header,
  children,
  scrollRef,
  onScroll,
  collapsed = false,
  floating,
}: {
  /** 시트가 놓이는 영역. 이 높이로 멈춤 높이를 정한다. */
  areaRef: RefObject<HTMLElement | null>;
  header: ReactNode;
  children: ReactNode;
  scrollRef?: RefObject<HTMLDivElement | null>;
  onScroll?: () => void;
  collapsed?: boolean;
  floating?: ReactNode;
}) {
  useCopyVersion();
  const [areaHeight, setAreaHeight] = useState(0);
  const [height, setHeight] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  // 머리를 누르고 있는 동안 손잡이를 SEED 누름 색으로 바꾼다 (손잡이 밖 머리를 눌러도).
  const [pressed, setPressed] = useState(false);

  useEffect(() => {
    const area = areaRef.current;
    if (!area) return;
    const observer = new ResizeObserver(() => setAreaHeight(area.clientHeight));
    observer.observe(area);
    setAreaHeight(area.clientHeight);
    return () => observer.disconnect();
  }, [areaRef]);

  const middle =
    areaHeight > 0 ? Math.max(PEEK_HEIGHT, Math.round(areaHeight / 2 - MIDDLE_GAP)) : PEEK_HEIGHT;
  // 가장 높이: 정원 영역 끝(종가 기준 배너 바로 아래)까지.
  const top = Math.max(middle, areaHeight);
  // 평소에는 처음 높이 아래로 내릴 수 없다. 식물 포커스로 접혔을 때만 머리만 남는 높이가 있다.
  const snaps = collapsed ? [PEEK_HEIGHT, middle, top] : [middle, top];
  // 영역 크기가 바뀌면 (회전 등) 지금 높이를 멈춤 높이 안으로 다시 묶는다.
  const shown = clampSheetHeight(height ?? middle, snaps);

  // 접힐 때 높이를 기억해 두었다가 풀리면 되돌린다.
  const beforeCollapse = useRef<number | null>(null);
  const wasCollapsed = useRef(collapsed);
  useEffect(() => {
    if (collapsed === wasCollapsed.current) return;
    wasCollapsed.current = collapsed;
    if (collapsed) {
      beforeCollapse.current = height;
      setHeight(PEEK_HEIGHT);
    } else {
      setHeight(beforeCollapse.current);
      beforeCollapse.current = null;
    }
  }, [collapsed, height]);

  // 머리 탭·끌기 뒤 따라오는 클릭을 이 시각까지 버린다.
  const swallowClickUntil = useRef(0);
  useEffect(() => {
    const swallow = (event: MouseEvent) => {
      if (performance.now() >= swallowClickUntil.current) return;
      event.preventDefault();
      event.stopPropagation();
    };
    document.addEventListener("click", swallow, true);
    return () => document.removeEventListener("click", swallow, true);
  }, []);

  const drag = useRef<{
    pointerId: number;
    action: boolean;
    startY: number;
    startHeight: number;
    lastY: number;
    lastAt: number;
    velocity: number;
    moved: boolean;
  } | null>(null);

  const onPointerDown = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      // 머리 안의 버튼(`data-sheet-action`)은 탭하면 제 동작만 하고(높이를 바꾸지 않는다), 끌면 시트를 끈다.
      const action = (event.target as Element).closest("[data-sheet-action]") !== null;
      if (!action) setPressed(true);
      drag.current = {
        pointerId: event.pointerId,
        action,
        startY: event.clientY,
        startHeight: shown,
        lastY: event.clientY,
        lastAt: performance.now(),
        velocity: 0,
        moved: false,
      };
    },
    [shown]
  );

  const onPointerMove = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      const state = drag.current;
      if (!state) return;
      const dy = state.startY - event.clientY;
      if (!state.moved && Math.abs(dy) < DRAG_SLOP) return;
      if (!state.moved) {
        state.moved = true;
        setDragging(true);
        setPressed(true);
        // 끌기가 시작된 뒤에만 잡는다 — 탭은 누른 요소(머리 안 버튼)에 그대로 클릭이 간다.
        event.currentTarget.setPointerCapture(state.pointerId);
      }
      const now = performance.now();
      // 위로 끌면 양수 (커지는 쪽).
      state.velocity = (state.lastY - event.clientY) / Math.max(now - state.lastAt, 1);
      state.lastY = event.clientY;
      state.lastAt = now;
      setHeight(clampSheetHeight(state.startHeight + dy, snaps));
    },
    [snaps]
  );

  const onPointerUp = useCallback(() => {
    const state = drag.current;
    drag.current = null;
    setDragging(false);
    setPressed(false);
    if (!state) return;
    if (!state.moved && state.action) return;
    swallowClickUntil.current = performance.now() + GHOST_CLICK_MS;
    if (!state.moved) {
      // 탭: 머리만 → 중간, 중간 → 전체, 전체 → 중간.
      setHeight(state.startHeight < middle ? middle : state.startHeight < top ? top : middle);
      return;
    }
    setHeight(sheetSnap(shown, state.velocity, snaps));
  }, [snaps, middle, top, shown]);

  return (
    <section
      aria-label={m.home_garden_sheet_label()}
      // seed-ignore: SEED 그림자(s1~s3)는 모두 아래로 떨어져 화면 아래에 붙은 시트 위쪽에는 보이지 않는다 — 위로 올린 그림자만 직접 둔다
      className="bg-bg-layer-floating absolute inset-x-0 bottom-0 z-1 flex flex-col rounded-t-r5 shadow-[0_-4px_16px_rgba(0,0,0,0.18)]"
      style={{
        height: shown,
        transition: dragging ? "none" : `height ${SNAP_MS}ms cubic-bezier(0.2, 0.8, 0.2, 1)`,
      }}
    >
      {floating && (
        <div className="pointer-events-none absolute inset-x-0 bottom-full flex justify-center pb-x3">
          <div className="pointer-events-auto">{floating}</div>
        </div>
      )}
      {/* 머리 전체를 끌 수 있다. 키보드·보조기기는 손잡이 버튼으로 높이를 바꾼다. */}
      <div
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        className="shrink-0 cursor-grab touch-none select-none"
      >
        <div className="flex justify-center">
          {/* seed-ignore: SEED BottomSheet.Handle 은 BottomSheet(모달 Drawer) 안에서만 동작한다 — 정원 시트는 정원과 함께 보이는 비모달 시트라 손잡이 모양(bottomSheetHandle 레시피)만 쓰고 키보드용 버튼은 직접 둔다 */}
          <button
            type="button"
            aria-label={shown < top ? m.home_garden_sheet_expand() : m.home_garden_sheet_collapse()}
            onClick={(event) => {
              // 포인터 탭은 onPointerUp 이 처리한다. 키보드(Enter·Space)일 때만 여기서 바꾼다.
              if (event.detail !== 0) return;
              setHeight(shown < top ? top : middle);
            }}
            className="relative h-x5 w-x16"
          >
            <span className={handleClasses.root} data-active={pressed || undefined} />
          </button>
        </div>
        {header}
      </div>
      <div
        ref={scrollRef}
        onScroll={onScroll}
        className="min-h-0 flex-1 overflow-y-auto [&::-webkit-scrollbar]:hidden"
      >
        {children}
      </div>
    </section>
  );
}
