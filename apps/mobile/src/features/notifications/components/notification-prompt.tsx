"use client";

import { useEffect, useRef, useState } from "react";
import { usePortfolioStore } from "@mobile/features/portfolio/stores/portfolio-store";
import { useRebalancingStore } from "@mobile/features/rebalancing/stores/rebalancing-store";
import { accountStorage } from "@mobile/lib/account-storage";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { notificationsSupported } from "@mobile/lib/native/dev-notifications";
import {
  notificationPermission,
  requestNotificationPermission,
} from "@mobile/lib/native/notifications";
import { isCopyPreview } from "@mobile/lib/native/session-token";
import { getStorageMode } from "@mobile/lib/storage-mode";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import {
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogRoot,
  AlertDialogTitle,
} from "@mobile/seed-design/ui/alert-dialog";
import { m } from "@seedbook/domain/copy";
import type { NotificationKind } from "@seedbook/domain/notifications";
import {
  currentNotificationSettings,
  syncNotificationSettings,
  useNotificationSettingsStore,
} from "../stores/notification-settings-store";
import {
  askDecision,
  askedNotificationKinds,
  dueNotificationAsk,
  notificationAskCopy,
  notificationAskKey,
} from "../utils/notification-asks";
import { NOTIFICATIONS_CHANGED_EVENT } from "./notification-runner";

/** 화면이 자리 잡은 뒤에 묻는다 (심기 연출·저장 직후 화면 전환·다른 안내와 겹치지 않게). */
const PROMPT_DELAY_MS = 1_500;

const markAsked = (kind: NotificationKind) => accountStorage.setItem(notificationAskKey(kind), "1");

function dueAsk(): NotificationKind | null {
  return dueNotificationAsk({
    portfolios: usePortfolioStore.getState().portfolios,
    sessionCount: useRebalancingStore.getState().sessions.length,
    asked: askedNotificationKinds(accountStorage),
  });
}

/**
 * 알림 안내 (`utils/notification-asks.ts`). 알림 종류마다 그 알림이 뜻을 갖게 될 때 한 번 묻는다 — 목표를 정하면
 * 목표 도달, 목표 비중을 정하면 비중 이탈, 처음 리밸런싱을 시작하면 할 일 남음. 네이티브 앱(dev 서버 브라우저는 흉내)·클라우드 저장에서만.
 *
 * - "알림 받기": 권한을 아직 정하지 않았으면 시스템 권한 팝업을 띄우고(처음 한 번), 그 종류 알림을 켠다.
 * - "나중에"(닫기 포함): 그 종류 알림만 끈다 (계정 알림 설정). 다시 묻지 않는다 — 설정에서 켤 수 있다.
 *
 * 한 번에 하나만 묻고, 다음 안내는 다음 기회(store 가 바뀌거나 앱을 다시 볼 때)로 미룬다. 다른 안내(생체 인증
 * 로그인 등)가 떠 있을 때도 미룬다.
 */
export function NotificationPrompt() {
  // 문구 검수 앱의 미리보기(dev)에서는 안내가 화면을 가리지 않게 묻지 않는다. 운영 빌드에서는 상수 false.
  if (isCopyPreview()) return null;
  return <NotificationAsk />;
}

function NotificationAsk() {
  useCopyVersion();
  const [ask, setAsk] = useState<NotificationKind | null>(null);
  const [busy, setBusy] = useState(false);
  /** 안내가 떠 있다 — 닫힐 때까지 다음 안내를 고르지 않는다. */
  const showingRef = useRef(false);

  useEffect(() => {
    if (!notificationsSupported(window.navigator.userAgent)) return;
    if (getStorageMode() !== "cloud") return;

    let timer: ReturnType<typeof setTimeout> | null = null;
    let checking = false;
    let done = false;

    const decide = async () => {
      const kind = dueAsk();
      if (!kind || document.querySelector('[role="alertdialog"]')) return;
      const permission = await notificationPermission();
      if (permission === "unavailable") return;
      // 다른 기기에서 바꾼 설정으로 판단한다 (끈 알림은 묻지 않는다).
      await syncNotificationSettings();
      if (done) return;
      const decision = askDecision(permission, currentNotificationSettings()[kind]);
      if (decision === "wait") return;
      if (decision === "skip") {
        markAsked(kind);
        return decide();
      }
      showingRef.current = true;
      setAsk(kind);
    };

    const check = () => {
      if (done || timer || checking || showingRef.current || !dueAsk()) return;
      timer = setTimeout(() => {
        timer = null;
        checking = true;
        void decide().finally(() => {
          checking = false;
        });
      }, PROMPT_DELAY_MS);
    };

    check();
    const unsubscribePortfolios = usePortfolioStore.subscribe(check);
    const unsubscribeRebalancing = useRebalancingStore.subscribe(check);
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") check();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      done = true;
      unsubscribePortfolios();
      unsubscribeRebalancing();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      if (timer) clearTimeout(timer);
    };
  }, []);

  const finish = (kind: NotificationKind) => {
    markAsked(kind);
    setAsk(null);
    showingRef.current = false;
  };

  /** "나중에"·닫기 (버튼이 대화상자를 닫으면 `onOpenChange` 로 온다). */
  const later = () => {
    if (!ask || busy) return;
    useNotificationSettingsStore.getState().update({ [ask]: false });
    finish(ask);
  };

  const allow = async () => {
    if (!ask) return;
    setBusy(true);
    const granted =
      (await notificationPermission()) === "granted" || (await requestNotificationPermission());
    setBusy(false);
    if (granted) useNotificationSettingsStore.getState().update({ [ask]: true });
    window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED_EVENT));
    finish(ask);
  };

  const copy = ask ? notificationAskCopy(ask) : null;

  return (
    <AlertDialogRoot open={ask !== null} onOpenChange={(next) => !next && later()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{copy?.title}</AlertDialogTitle>
          <AlertDialogDescription>{copy?.description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <div className="flex w-full gap-x2">
            <AlertDialogAction variant="neutralWeak" size="large" flexGrow disabled={busy}>
              {m.common_later()}
            </AlertDialogAction>
            <ActionButton
              variant="neutralSolid"
              size="large"
              flexGrow
              loading={busy}
              onClick={allow}
            >
              {m.notify_ask_allow()}
            </ActionButton>
          </div>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialogRoot>
  );
}
