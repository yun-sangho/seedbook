"use client";

import { type PointerEvent as ReactPointerEvent, useEffect, useId, useRef, useState } from "react";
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
import { reloadApp } from "@mobile/lib/device-storage";
import {
  currentDevNotificationState,
  type DevNotificationState,
  setDevNotificationState,
} from "@mobile/lib/native/dev-notifications";
import { signOutAndReload } from "@mobile/lib/sign-out";
import {
  BottomSheetBody,
  BottomSheetContent,
  BottomSheetRoot,
} from "@mobile/seed-design/ui/bottom-sheet";
import { List, ListButtonItem, ListRadioItem } from "@mobile/seed-design/ui/list";
import { ListHeader } from "@mobile/seed-design/ui/list-header";
import { Radiomark } from "@mobile/seed-design/ui/radio-group";
import { List as SeedList } from "@seed-design/react";
import { NOTIFICATION_KINDS } from "@seedbook/domain/notifications";

/**
 * 개발용 FAB — dev 빌드에서만 (`dev-tools.tsx` 가 운영 빌드에서 빼낸다). 로그인 화면·가입 단계·모든 화면 위에 떠
 * 있고, 끌어서 비켜 둘 수 있다. 누르면 시트:
 *
 * - 시나리오: 지금 사용자·시나리오, 골라서 그 시나리오로 다시 로그인 (서버가 매번 처음 상태로 되돌린다 —
 *   `POST /api/auth/dev-login`, `lib/dev-login.ts`).
 * - 알림: 권한 흉내(`lib/native/dev-notifications.ts`, 바꾸면 앱을 다시 연다), 알림 안내 다시 받기
 *   (`notification-asks.ts`), 예시 알림 넣기(`POST /api/dev/notifications`). 계정이 필요한 것은 로그인했을 때만.
 * - 로그인: 로그아웃.
 *
 * 개발용 스위치를 더할 때는 여기에 둔다 (설정 화면에 따로 두지 않는다).
 */
export default function DevFab() {
  const [open, setOpen] = useState(false);
  const { position, dragHandlers, wasDragged } = useDraggable();

  return (
    <>
      {/* 시트가 열려 있는 동안은 숨긴다 — 시트 내용을 가리지 않게. */}
      <button
        type="button"
        aria-label="개발 도구"
        hidden={open}
        {...dragHandlers}
        onClick={() => {
          if (!wasDragged()) setOpen(true);
        }}
        style={{ right: position.right, bottom: position.bottom, touchAction: "none" }}
        className="t3-bold fixed z-[1000] flex size-x12 items-center justify-center rounded-full bg-bg-neutral-inverted text-fg-neutral-inverted opacity-80 shadow-lg"
      >
        DEV
      </button>
      <BottomSheetRoot open={open} onOpenChange={setOpen}>
        <BottomSheetContent title="개발 도구" showHandle>
          <BottomSheetBody>
            <div className="flex max-h-[70dvh] flex-col gap-x4 overflow-y-auto pb-x4">
              <ScenarioSection />
              <NotificationSection />
              <SignInSection />
            </div>
          </BottomSheetBody>
        </BottomSheetContent>
      </BottomSheetRoot>
    </>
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

function ScenarioSection() {
  const user = useSignedInUser();
  const options = useScenarioOptions();
  const [pending, setPending] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const headerId = useId();
  const current = user ? scenarioOfUserId(user.id) : null;
  const currentLabel = options.find((o) => o.name === current)?.label ?? current;

  const signIn = async (name: string) => {
    setPending(name);
    setFailed(false);
    if (await signInToDevScenario(name, APP_HOME)) return;
    setPending(null);
    setFailed(true);
  };

  return (
    <section aria-labelledby={headerId}>
      <ListHeader id={headerId} variant="mediumWeak">
        시나리오
      </ListHeader>
      <p className="t3-regular text-fg-neutral-muted px-x4 pb-x2 break-keep">
        {user
          ? `지금: ${user.name || "이름 없음"} · ${currentLabel ?? `시나리오 아님 (${user.id})`}`
          : "지금: 로그인 전"}
        {" — "}골라서 그 시나리오의 처음 상태로 다시 로그인해요.
      </p>
      {failed && (
        <p role="alert" className="t3-regular text-fg-critical px-x4 pb-x2">
          로그인하지 못했어요 (dev 서버·DB 확인)
        </p>
      )}
      <List>
        {options.map((option) => (
          <ListButtonItem
            key={option.name}
            title={option.name === current ? `${option.label} (지금)` : option.label}
            detail={pending === option.name ? "들어가는 중…" : option.description || undefined}
            disabled={pending !== null}
            onClick={() => void signIn(option.name)}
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
  { state: "off", title: "흉내 안 함", detail: "운영 브라우저처럼 알림 화면이 보이지 않음" },
];

function NotificationSection() {
  const user = useSignedInUser();
  const [notifications] = useState(currentDevNotificationState);
  const permissionId = useId();
  const sectionId = useId();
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
    <section aria-labelledby={sectionId}>
      <ListHeader id={sectionId} variant="mediumWeak">
        알림
      </ListHeader>
      <p id={permissionId} className="t3-medium text-fg-neutral-muted px-x4 pb-x1">
        알림 권한 흉내
      </p>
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
    </section>
  );
}

function SignInSection() {
  const user = useSignedInUser();
  const headerId = useId();
  return (
    <section aria-labelledby={headerId}>
      <ListHeader id={headerId} variant="mediumWeak">
        로그인
      </ListHeader>
      {user ? (
        <List>
          <ListButtonItem title="로그아웃" onClick={() => void signOutAndReload()} />
        </List>
      ) : (
        <p className="t3-regular text-fg-neutral-muted px-x4">로그인하지 않았어요</p>
      )}
    </section>
  );
}
