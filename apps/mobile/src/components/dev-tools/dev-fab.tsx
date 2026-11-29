"use client";

import {
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { IconChevronLeftLine, IconXmarkLine } from "@karrotmarket/react-monochrome-icon";
import { useNotificationInboxStore } from "@mobile/features/notifications/stores/notification-inbox-store";
import {
  LEGACY_PROMPTED_KEY,
  notificationAskKey,
} from "@mobile/features/notifications/utils/notification-asks";
import { accountFetch, accountStorage } from "@mobile/lib/account-storage";
import { apiFetch } from "@mobile/lib/api-client";
import { useSession } from "@mobile/lib/auth-client";
import { scenarioOfUserId, signInToDevScenario } from "@mobile/lib/dev-login";
import { APP_HOME } from "@mobile/lib/device";
import { reloadApp, restartAppAt } from "@mobile/lib/device-storage";
import {
  currentDevNotificationState,
  type DevNotificationState,
  setDevNotificationState,
} from "@mobile/lib/native/dev-notifications";
import { signOutAndReload } from "@mobile/lib/sign-out";
import { Badge } from "@mobile/seed-design/ui/badge";
import { List, ListButtonItem, ListRadioItem } from "@mobile/seed-design/ui/list";
import { ListHeader } from "@mobile/seed-design/ui/list-header";
import { Radiomark } from "@mobile/seed-design/ui/radio-group";
import { List as SeedList } from "@seed-design/react";
import { NOTIFICATION_KINDS } from "@seedbook/domain/notifications";

/**
 * 개발용 FAB — dev 빌드에서만 (`dev-tools.tsx` 가 운영 빌드에서 빼낸다). 로그인 화면·가입 단계·모든 화면 위에 떠
 * 있고, 끌어서 비켜 둘 수 있다. 누르면 1단계 항목이 펼쳐지고, 항목을 누르면 그 항목의 화면이 화면 전체로 열린다:
 *
 * - 유저 상태: 지금 계정과 상태. 고르면 어느 화면에서든 그 상태의 사용자로 바뀐다 — "로그인 전" 은 로그아웃,
 *   그 밖의 상태는 dev 시나리오(`server/dev-scenarios/`)를 서버가 매번 처음 상태로 되돌려 그 사용자로 로그인
 *   (`POST /api/auth/dev-login`, `lib/dev-login.ts`).
 * - 알림: 권한 흉내(`lib/native/dev-notifications.ts`, 바꾸면 앱을 다시 연다), 알림 안내 다시 받기
 *   (`notification-asks.ts`), 예시 알림 넣기(`POST /api/dev/notifications`). 계정이 필요한 것은 로그인했을 때만.
 *
 * 개발용 스위치를 더할 때는 `PAGES` 에 항목을 더한다 (설정 화면에 따로 두지 않는다).
 */
const PAGES = [
  { id: "user-state", title: "유저 상태", Content: UserStatePage },
  { id: "notifications", title: "알림", Content: NotificationPage },
] as const;

type PageId = (typeof PAGES)[number]["id"];

/** 펼친 항목 한 줄의 높이와 간격 (FAB 위로 쌓는다). */
const MENU_GAP_PX = 8;

export default function DevFab() {
  const [expanded, setExpanded] = useState(false);
  const [pageId, setPageId] = useState<PageId | null>(null);
  const { position, dragHandlers, wasDragged } = useDraggable();
  const page = PAGES.find((p) => p.id === pageId) ?? null;

  if (page) {
    return (
      <DevPage title={page.title} onClose={() => setPageId(null)}>
        {<page.Content />}
      </DevPage>
    );
  }

  return (
    <>
      {expanded && (
        <div
          role="menu"
          aria-label="개발 도구"
          style={{ right: position.right, bottom: position.bottom + FAB_SIZE_PX + MENU_GAP_PX }}
          className="fixed z-[1000] flex flex-col items-end gap-x2"
        >
          {PAGES.map((item) => (
            <button
              key={item.id}
              type="button"
              role="menuitem"
              onClick={() => {
                setExpanded(false);
                setPageId(item.id);
              }}
              className="t4-bold rounded-full bg-bg-neutral-inverted px-x4 py-x2_5 text-fg-neutral-inverted shadow-lg"
            >
              {item.title}
            </button>
          ))}
        </div>
      )}
      <button
        type="button"
        aria-label={expanded ? "개발 도구 닫기" : "개발 도구"}
        aria-expanded={expanded}
        {...dragHandlers}
        onClick={() => {
          if (!wasDragged()) setExpanded((value) => !value);
        }}
        style={{ right: position.right, bottom: position.bottom, touchAction: "none" }}
        className={`t3-bold fixed z-[1000] flex size-x12 items-center justify-center rounded-full bg-bg-neutral-inverted text-fg-neutral-inverted shadow-lg ${
          expanded ? "" : "opacity-80"
        }`}
      >
        {expanded ? <IconXmarkLine width={20} height={20} /> : "DEV"}
      </button>
    </>
  );
}

/** 항목 하나의 화면 — 앱 화면 위에 화면 전체로 덮는다. 닫으면 FAB 로 돌아간다. */
function DevPage({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const titleId = useId();
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="bg-bg-layer-default text-fg-neutral fixed inset-0 z-[1000] flex flex-col pt-[env(safe-area-inset-top)]"
    >
      <div className="flex h-x12 shrink-0 items-center gap-x2 px-x2">
        <button
          type="button"
          aria-label="닫기"
          onClick={onClose}
          className="flex size-x10 items-center justify-center rounded-full"
        >
          <IconChevronLeftLine width={24} height={24} />
        </button>
        <h2 id={titleId} className="t6-bold">
          {title}
        </h2>
        <span className="t2-medium text-fg-neutral-subtle ml-auto pr-x2">개발용</span>
      </div>
      <div className="flex-1 overflow-y-auto pb-[calc(env(safe-area-inset-bottom)+24px)]">
        {children}
      </div>
    </div>
  );
}

const DRAG_THRESHOLD_PX = 6;
const FAB_SIZE_PX = 48;
/** 처음 자리: 오른쪽 아래, 하단 탭 위. */
const INITIAL_POSITION = { right: 16, bottom: 96 };
/** 끌어 둔 자리 — 시트를 열고 닫거나 화면이 바뀌어도 그대로 (새로고침하면 처음 자리). */
let rememberedPosition = INITIAL_POSITION;

function clamp(value: number, max: number) {
  return Math.min(Math.max(0, value), Math.max(0, max));
}

/** 끌어서 옮기는 버튼. 조금 움직인 것은 누른 것으로 본다. */
function useDraggable() {
  const [position, setPosition] = useState(rememberedPosition);
  const drag = useRef<{ x: number; y: number; right: number; bottom: number } | null>(null);
  const dragged = useRef(false);

  useEffect(() => {
    rememberedPosition = position;
  }, [position]);

  const onPointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    drag.current = { x: event.clientX, y: event.clientY, ...position };
    dragged.current = false;
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };
  const onPointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const start = drag.current;
    if (!start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (!dragged.current && Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
    dragged.current = true;
    setPosition({
      right: clamp(start.right - dx, window.innerWidth - FAB_SIZE_PX),
      bottom: clamp(start.bottom - dy, window.innerHeight - FAB_SIZE_PX),
    });
  };
  const onPointerUp = () => {
    drag.current = null;
  };

  return {
    position,
    dragHandlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp },
    wasDragged: () => dragged.current,
  };
}

interface ScenarioOption {
  name: string;
  label: string;
  description: string;
}

function useScenarioOptions(): ScenarioOption[] {
  const [options, setOptions] = useState<ScenarioOption[]>([]);
  useEffect(() => {
    let cancelled = false;
    void apiFetch("/api/auth/dev-login")
      .then((res) => (res.ok ? res.json() : null))
      .then((body: { scenarios?: ScenarioOption[] } | null) => {
        if (!cancelled && Array.isArray(body?.scenarios)) setOptions(body.scenarios);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);
  return options;
}

function useSignedInUser(): { id: string; name: string } | null {
  const { data } = useSession();
  const user = data?.user as { id?: unknown; name?: unknown } | undefined;
  if (typeof user?.id !== "string") return null;
  return { id: user.id, name: typeof user.name === "string" ? user.name : "" };
}

/** 로그인하지 않은 상태 — 고르면 로그아웃한다 (시나리오 사용자가 아니다). */
const SIGNED_OUT = "signed-out";
const SIGNED_OUT_OPTION: ScenarioOption = {
  name: SIGNED_OUT,
  label: "로그인 전",
  description: "로그아웃해서 로그인 화면부터 봐요.",
};

/**
 * 유저 상태 묶음 — 찾기 쉽게 화면에서만 나눈다 (로그인 전을 뺀 목록·설명은 서버 `server/dev-scenarios/scenarios.ts`).
 * 여기 없는 상태는 "그 밖의 상태" 로 간다.
 */
const SCENARIO_GROUPS: { title: string; names: readonly string[] }[] = [
  { title: "가입", names: [SIGNED_OUT, "new-user", "consented"] },
  {
    title: "포트폴리오·식물",
    names: ["empty-pot", "seed-planted", "near-goal", "drifting", "rain"],
  },
];
const OTHER_GROUP = "그 밖의 상태";

function groupScenarios(options: ScenarioOption[]): { title: string; options: ScenarioOption[] }[] {
  const grouped = SCENARIO_GROUPS.map((group) => ({
    title: group.title,
    options: options.filter((o) => group.names.includes(o.name)),
  }));
  const known = new Set(SCENARIO_GROUPS.flatMap((g) => g.names));
  grouped.push({ title: OTHER_GROUP, options: options.filter((o) => !known.has(o.name)) });
  return grouped.filter((group) => group.options.length > 0);
}

function UserStatePage() {
  const user = useSignedInUser();
  const scenarios = useScenarioOptions();
  const options = scenarios.length > 0 ? [SIGNED_OUT_OPTION, ...scenarios] : [SIGNED_OUT_OPTION];
  const [pending, setPending] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const current = user ? scenarioOfUserId(user.id) : SIGNED_OUT;
  const currentLabel = scenarios.find((o) => o.name === current)?.label ?? null;

  const switchTo = async (name: string) => {
    if (name === SIGNED_OUT) {
      // 이미 로그아웃했으면 로그인 화면을 새로 연다 — 어느 상태에서든 고르면 그 상태로 간다.
      await (user ? signOutAndReload() : restartAppAt(APP_HOME));
      return;
    }
    setPending(name);
    setFailed(false);
    if (await signInToDevScenario(name, APP_HOME)) return;
    setPending(null);
    setFailed(true);
  };

  return (
    <div className="flex flex-col gap-x2 pt-x2">
      <section
        aria-label="지금 계정"
        className="bg-bg-neutral-weak mx-x4 flex flex-col gap-x0_5 rounded-r3 px-x4 py-x3"
      >
        <span className="t2-medium text-fg-neutral-subtle">지금</span>
        {user ? (
          <>
            <span className="t5-bold">{user.name || "이름 없음"}</span>
            <span className="t3-regular text-fg-neutral-muted">
              {currentLabel ?? "시나리오 아님"} · {user.id}
            </span>
          </>
        ) : (
          <span className="t5-bold">로그인 전</span>
        )}
      </section>
      <p className="t3-regular text-fg-neutral-subtle px-x4 break-keep">
        고르면 어느 화면에서든 그 상태의 사용자로 바뀌어요. 매번 처음 상태로 들어가요.
      </p>
      {failed && (
        <p role="alert" className="t3-regular text-fg-critical px-x4">
          들어가지 못했어요 (dev 서버·DB 확인)
        </p>
      )}
      {groupScenarios(options).map((group) => (
        <ScenarioGroup
          key={group.title}
          title={group.title}
          options={group.options}
          current={current}
          pending={pending}
          onPick={(name) => void switchTo(name)}
        />
      ))}
    </div>
  );
}

function ScenarioGroup({
  title,
  options,
  current,
  pending,
  onPick,
}: {
  title: string;
  options: ScenarioOption[];
  current: string | null;
  pending: string | null;
  onPick: (name: string) => void;
}) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId}>
      <ListHeader id={titleId} variant="mediumWeak" className="pt-x3">
        {title}
      </ListHeader>
      <List>
        {options.map((option) => (
          <ListButtonItem
            key={option.name}
            title={
              <span className="flex items-center gap-x1_5">
                {option.label}
                {option.name === current && (
                  <Badge tone="brand" variant="weak" size="medium">
                    지금
                  </Badge>
                )}
              </span>
            }
            detail={
              <span className="line-clamp-2">
                {pending === option.name ? "들어가는 중…" : option.description}
              </span>
            }
            disabled={pending !== null}
            onClick={() => onPick(option.name)}
          />
        ))}
      </List>
    </section>
  );
}

const PERMISSION_CHOICES: { state: DevNotificationState; title: string; detail: string }[] = [
  {
    state: "prompt",
    title: "아직 정하지 않음",
    detail: "막 설치한 앱처럼, 받기를 누르면 바로 허용",
  },
  { state: "granted", title: "허용", detail: "알림을 허용한 앱" },
  { state: "denied", title: "거절", detail: "휴대폰 설정에서 알림을 막은 앱" },
];

function NotificationPage() {
  const user = useSignedInUser();
  const [notifications] = useState(currentDevNotificationState);
  const permissionId = useId();
  const [askReset, setAskReset] = useState(false);
  const [samples, setSamples] = useState<"idle" | "added" | "failed">("idle");

  const changeNotifications = (state: DevNotificationState) => {
    setDevNotificationState(state);
    void reloadApp();
  };

  const resetAsks = () => {
    for (const kind of NOTIFICATION_KINDS) accountStorage.removeItem(notificationAskKey(kind));
    accountStorage.removeItem(LEGACY_PROMPTED_KEY);
    setAskReset(true);
  };

  const addSamples = async () => {
    try {
      const response = await accountFetch("/api/dev/notifications", {
        method: "POST",
        credentials: "include",
      });
      if (!response.ok) throw new Error(`samples ${response.status}`);
      await useNotificationInboxStore.getState().load();
      setSamples("added");
    } catch {
      setSamples("failed");
    }
  };

  return (
    <div>
      <ListHeader id={permissionId} variant="mediumWeak">
        알림 권한 흉내
      </ListHeader>
      <List asChild>
        <SeedList.RadioRoot
          value={notifications}
          onValueChange={(value) => changeNotifications(value as DevNotificationState)}
          aria-labelledby={permissionId}
        >
          {PERMISSION_CHOICES.map(({ state, title, detail }) => (
            <ListRadioItem
              key={state}
              value={state}
              title={title}
              detail={detail}
              suffix={<Radiomark tone="neutral" size="large" />}
            />
          ))}
        </SeedList.RadioRoot>
      </List>
      {user && (
        <ListHeader variant="mediumWeak" className="pt-x3">
          알림 안내·알림함
        </ListHeader>
      )}
      {user && (
        <List>
          <ListButtonItem
            title="알림 안내 다시 받기"
            detail={
              askReset
                ? "지웠어요. 조건이 맞으면 다시 물어요"
                : "목표·비중·리밸런싱 안내를 물은 기록을 지워요"
            }
            onClick={resetAsks}
          />
          <ListButtonItem
            title="예시 알림 넣기"
            detail={
              samples === "added"
                ? "넣었어요. 알림 벨에서 확인해요"
                : samples === "failed"
                  ? "넣지 못했어요 (dev 서버·로그인 확인)"
                  : "알림함에 목표·비중·리밸런싱 알림을 하나씩 넣어요"
            }
            onClick={() => void addSamples()}
          />
        </List>
      )}
    </div>
  );
}
