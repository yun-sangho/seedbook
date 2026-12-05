import {
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { IconChevronLeftLine, IconGearLine } from "@karrotmarket/react-monochrome-icon";
import { useNotificationInboxStore } from "@mobile/features/notifications/stores/notification-inbox-store";
import {
  LEGACY_PROMPTED_KEY,
  notificationAskKey,
} from "@mobile/features/notifications/utils/notification-asks";
import { usePortfolioStore } from "@mobile/features/portfolio/stores/portfolio-store";
import type { PortfolioItem } from "@mobile/features/portfolio/types/types";
import { accountFetch, accountStorage } from "@mobile/lib/account-storage";
import { apiFetch } from "@mobile/lib/api-client";
import { useSession } from "@mobile/lib/auth-client";
import {
  clearPendingDevDeviceState,
  readPendingDevDeviceState,
  withDevDriftSince,
} from "@mobile/lib/dev-device-state";
import { scenarioOfUserId, signInToDevScenario } from "@mobile/lib/dev-login";
import { reloadApp, restartAppAt } from "@mobile/lib/device-storage";
import {
  currentDevNotificationState,
  type DevNotificationState,
  setDevNotificationState,
} from "@mobile/lib/native/dev-notifications";
import {
  type NotificationAuthorization,
  notificationAuthorization,
  openNotificationSettings,
  requestQuietNotifications,
} from "@mobile/lib/native/notification-settings";
import { signOutAndReload } from "@mobile/lib/sign-out";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import { Badge } from "@mobile/seed-design/ui/badge";
import { FloatingActionButton } from "@mobile/seed-design/ui/floating-action-button";
import { List, ListButtonItem, ListRadioItem } from "@mobile/seed-design/ui/list";
import { ListHeader } from "@mobile/seed-design/ui/list-header";
import { MenuContent, MenuItem, MenuRoot, MenuTrigger } from "@mobile/seed-design/ui/menu";
import { Radiomark } from "@mobile/seed-design/ui/radio-group";
import { Icon, List as SeedList } from "@seed-design/react";
import { APP_HOME } from "@seedbook/domain/app-routes";
import { NOTIFICATION_KINDS } from "@seedbook/domain/notifications";
import { triggerDevCrash } from "./dev-crash";

/**
 * 개발용 FAB — dev 빌드에서만 (`dev-tools.tsx` 가 운영 빌드에서 빼낸다). 로그인 화면·가입 단계·모든 화면 위에 떠
 * 있고, 끌어서 비켜 둘 수 있다. 누르면 1단계 항목이 메뉴로 펼쳐지고(SEED Floating Action Button + Menu), 항목을
 * 누르면 그 항목의 화면이 화면 전체로 열린다:
 *
 * - 유저 상태: 지금 계정과 상태. 고르면 어느 화면에서든 그 상태의 사용자로 바뀐다 — "로그인 전" 은 로그아웃,
 *   그 밖의 상태는 dev 시나리오(`server/dev-scenarios/`)를 서버가 매번 처음 상태로 되돌려 그 사용자로 로그인
 *   (`POST /api/auth/dev-login`, `lib/dev-login.ts`).
 * - 알림: 권한 흉내(`lib/native/dev-notifications.ts`, 바꾸면 앱을 다시 연다), 알림 안내 다시 받기
 *   (`notification-asks.ts`), 예시 알림·예시 공지 넣기(`POST /api/dev/notifications`). 계정이 필요한 것은 로그인했을 때만.
 *   네이티브 앱(Seedbook Dev, iOS)에서는 이 기기의 실제 권한과 조용한 알림 받기·휴대폰 알림 설정 열기
 *   (`lib/native/notification-settings.ts`)도 보인다.
 *
 * - 오류 화면: 일부러 렌더 오류를 내 오류 화면(`components/error-boundary.tsx`)을 본다 — 화면 하나 또는 앱 전체
 *   (`dev-crash.tsx`). 다시 시도하면 앱을 다시 열어 풀린다.
 *
 * 개발용 스위치를 더할 때는 `PAGES` 에 항목을 더한다 (설정 화면에 따로 두지 않는다).
 */
const PAGES = [
  { id: "user-state", title: "유저 상태", Content: UserStatePage },
  { id: "notifications", title: "알림", Content: NotificationPage },
  { id: "error-screen", title: "오류 화면", Content: ErrorScreenPage },
] as const;

type PageId = (typeof PAGES)[number]["id"];

/**
 * 빠른 로그인이 받아 둔 시나리오의 기기 상태(`lib/dev-device-state.ts`)를 새 계정의 포트폴리오가 오면 쓴다 — 식물
 * 시듦의 이탈 시작일은 동기화하지 않아 서버 시드로는 이 기기에 오지 않는다.
 */
function useApplyPendingDevDeviceState() {
  useEffect(() => {
    const pending = readPendingDevDeviceState();
    if (!pending) return;
    const apply = (portfolios: PortfolioItem[]) => {
      const next = withDevDriftSince(portfolios, pending.driftSince);
      if (!next) return false;
      clearPendingDevDeviceState();
      usePortfolioStore.setState({ portfolios: next });
      return true;
    };
    if (apply(usePortfolioStore.getState().portfolios)) return;
    const unsubscribe = usePortfolioStore.subscribe((state) => {
      if (apply(state.portfolios)) unsubscribe();
    });
    return unsubscribe;
  }, []);
}

export default function DevFab() {
  useApplyPendingDevDeviceState();
  const [menuOpen, setMenuOpen] = useState(false);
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
    <div
      style={{ right: position.right, bottom: position.bottom, touchAction: "none" }}
      className="fixed z-[1000]"
      {...dragHandlers}
    >
      {/* SEED Floating Action Button + Menu. 끌어서 옮긴 뒤에는 메뉴를 열지 않는다. */}
      <MenuRoot
        open={menuOpen}
        onOpenChange={(open) => setMenuOpen(open && !wasDragged())}
        placement="top-end"
        gutter={8}
      >
        <MenuTrigger asChild>
          <FloatingActionButton icon={<IconGearLine />} label="개발 도구" extended={false} />
        </MenuTrigger>
        <MenuContent aria-label="개발 도구">
          {PAGES.map((item) => (
            <MenuItem key={item.id} label={item.title} onClick={() => setPageId(item.id)} />
          ))}
        </MenuContent>
      </MenuRoot>
    </div>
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
        <ActionButton
          variant="ghost"
          layout="iconOnly"
          size="medium"
          aria-label="닫기"
          onClick={onClose}
        >
          <Icon svg={<IconChevronLeftLine />} />
        </ActionButton>
        <h2 id={titleId} className="t6-bold">
          {title}
        </h2>
        <Badge tone="neutral" variant="weak" className="ml-auto mr-x2">
          개발용
        </Badge>
      </div>
      <div className="flex-1 overflow-y-auto pb-[calc(env(safe-area-inset-bottom)+24px)]">
        {children}
      </div>
    </div>
  );
}

const DRAG_THRESHOLD_PX = 6;
/** SEED Floating Action Button 크기 (끌 때 화면 안에 두는 데만 쓴다). */
const FAB_SIZE_PX = 56;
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

  const onPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    drag.current = { x: event.clientX, y: event.clientY, ...position };
    dragged.current = false;
  };
  const onPointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    const start = drag.current;
    if (!start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (!dragged.current && Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
    // 끌기로 판단한 뒤에만 포인터를 붙잡는다 — 누르기만 하면 버튼이 그대로 클릭을 받는다.
    if (!dragged.current) event.currentTarget.setPointerCapture?.(event.pointerId);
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
const SIGNED_OUT_OPTION: ScenarioOption = { name: SIGNED_OUT, label: "로그인 전" };

/**
 * 유저 상태 묶음 — 찾기 쉽게 화면에서만 나눈다 (로그인 전을 뺀 목록·설명은 서버 `server/dev-scenarios/scenarios.ts`).
 * 여기 없는 상태는 "그 밖의 상태" 로 간다.
 */
const SCENARIO_GROUPS: { title: string; names: readonly string[] }[] = [
  { title: "가입", names: [SIGNED_OUT, "new-user", "consented"] },
  {
    title: "포트폴리오·식물",
    names: ["empty-pot", "seed-planted", "near-goal", "drifting", "drift-relative", "rain"],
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
            detail={pending === option.name ? "들어가는 중…" : undefined}
            disabled={pending !== null}
            onClick={() => onPick(option.name)}
          />
        ))}
      </List>
    </section>
  );
}

/** 알림 권한 흉내 — 아직 정하지 않음은 막 설치한 앱(받기를 누르면 바로 허용), 거절은 휴대폰 설정에서 막은 앱. */
const PERMISSION_CHOICES: { state: DevNotificationState; title: string }[] = [
  { state: "prompt", title: "아직 정하지 않음" },
  { state: "granted", title: "허용" },
  { state: "denied", title: "거절" },
];

/** 일부러 렌더 오류를 내 오류 화면을 본다. 화면 오류는 이 창을 닫으면 보인다. */
function ErrorScreenPage() {
  const [screenCrashed, setScreenCrashed] = useState(false);
  return (
    <List>
      <ListButtonItem
        title="화면 하나에서 오류 내기"
        detail={
          screenCrashed ? "냈어요 — 닫으면 보여요" : "앱바·탭 막대는 남고 화면 내용만 오류 화면"
        }
        onClick={() => {
          triggerDevCrash("screen");
          setScreenCrashed(true);
        }}
      />
      <ListButtonItem
        title="앱 전체에서 오류 내기"
        detail="앱 전체가 오류 화면으로 바뀌어요"
        onClick={() => triggerDevCrash("app")}
      />
    </List>
  );
}

function NotificationPage() {
  const user = useSignedInUser();
  const [notifications] = useState(currentDevNotificationState);
  const permissionId = useId();
  const [askReset, setAskReset] = useState(false);
  const [samples, setSamples] = useState<"idle" | "added" | "failed">("idle");
  const [sampleNotice, setSampleNotice] = useState<"idle" | "added" | "failed">("idle");
  // 네이티브 앱(iOS)의 실제 권한 — 브라우저·플러그인이 없는 바이너리에서는 null 이라 숨긴다.
  const [nativePermission, setNativePermission] = useState<NotificationAuthorization | null>(null);
  useEffect(() => {
    void notificationAuthorization().then(setNativePermission);
  }, []);

  const askQuietly = async () => {
    setNativePermission((await requestQuietNotifications()) ?? (await notificationAuthorization()));
  };

  const changeNotifications = (state: DevNotificationState) => {
    setDevNotificationState(state);
    void reloadApp();
  };

  const resetAsks = () => {
    for (const kind of NOTIFICATION_KINDS) accountStorage.removeItem(notificationAskKey(kind));
    accountStorage.removeItem(LEGACY_PROMPTED_KEY);
    setAskReset(true);
  };

  // 예시 알림(자산 알림 종류마다 하나, 이 계정) 또는 예시 공지(이 dev DB 의 모든 사용자).
  const addSample = async (
    kind: "alerts" | "notice",
    done: (result: "added" | "failed") => void
  ) => {
    try {
      const response = await accountFetch("/api/dev/notifications", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(kind === "notice" ? { kind: "notice" } : {}),
      });
      if (!response.ok) throw new Error(`samples ${response.status}`);
      await useNotificationInboxStore.getState().load();
      done("added");
    } catch {
      done("failed");
    }
  };
  const sampleDetail = (state: "idle" | "added" | "failed") =>
    state === "added"
      ? "넣었어요"
      : state === "failed"
        ? "넣지 못했어요 (dev 서버·로그인 확인)"
        : undefined;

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
          {PERMISSION_CHOICES.map(({ state, title }) => (
            <ListRadioItem
              key={state}
              value={state}
              title={title}
              suffix={<Radiomark tone="neutral" size="large" />}
            />
          ))}
        </SeedList.RadioRoot>
      </List>
      {nativePermission && (
        <ListHeader variant="mediumWeak" className="pt-x3">
          이 기기의 알림 권한 · {nativePermission}
        </ListHeader>
      )}
      {nativePermission && (
        <List>
          <ListButtonItem
            title="조용한 알림 받기 (provisional)"
            detail="팝업 없이 알림센터에만 와요. 이미 정한 권한은 그대로예요"
            onClick={() => void askQuietly()}
          />
          <ListButtonItem
            title="휴대폰 알림 설정 열기"
            onClick={() => void openNotificationSettings()}
          />
        </List>
      )}
      {user && (
        <ListHeader variant="mediumWeak" className="pt-x3">
          알림 안내·알림함
        </ListHeader>
      )}
      {user && (
        <List>
          <ListButtonItem
            title="알림 안내 다시 받기"
            detail={askReset ? "지웠어요" : undefined}
            onClick={resetAsks}
          />
          <ListButtonItem
            title="예시 알림 넣기"
            detail={sampleDetail(samples)}
            onClick={() => void addSample("alerts", setSamples)}
          />
          <ListButtonItem
            title="예시 공지 넣기"
            detail={sampleDetail(sampleNotice)}
            onClick={() => void addSample("notice", setSampleNotice)}
          />
        </List>
      )}
    </div>
  );
}
