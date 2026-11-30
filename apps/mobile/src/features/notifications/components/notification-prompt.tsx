"use client";

import { useEffect, useRef, useState } from "react";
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
  notificationAskCopy,
  notificationAskKey,
  onNotificationAskRequest,
} from "../utils/notification-asks";
import { NOTIFICATIONS_CHANGED_EVENT } from "./notification-runner";

/** 행동 뒤 화면이 자리 잡은 뒤에 묻는다 (심기 연출·저장 직후 화면 전환·다른 안내와 겹치지 않게). */
const PROMPT_DELAY_MS = 1_500;

const markAsked = (kind: NotificationKind) => accountStorage.setItem(notificationAskKey(kind), "1");
const askedBefore = (kind: NotificationKind) => askedNotificationKinds(accountStorage).has(kind);

/**
 * 알림 안내 (`utils/notification-asks.ts`). 알림 종류마다 그 알림이 뜻을 갖게 되는 행동 바로 뒤에 한 번 묻는다 —
 * 목표를 정하면 목표 도달, 목표 비중을 저장하면 비중 이탈, 리밸런싱을 시작하면 할 일 남음 (store 동작이
 * `requestNotificationAsk` 로 알린다). 앱을 열거나 데이터가 바뀌었다고(동기화·새 기기) 묻지 않는다.
 * 네이티브 앱(dev 서버 브라우저는 흉내)·클라우드 저장에서만.
 *
 * - "알림 받기": 권한을 아직 정하지 않았으면 시스템 권한 팝업을 띄우고(처음 한 번), 그 종류 알림을 켠다.
 * - "나중에"(닫기 포함): 그 종류 알림만 끈다 (계정 알림 설정). 다시 묻지 않는다 — 설정에서 켤 수 있다.
 *
 * 한 번에 하나만 묻고, 그 사이에 온 요청은 차례로 묻는다. 다른 안내(생체 인증 로그인 등)가 떠 있으면 그 요청은 묻지
 * 않는다 (다음 같은 행동 때 묻는다).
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
  /** 묻기를 기다리는 요청 (차례대로, 같은 종류는 한 번). */
  const queueRef = useRef<NotificationKind[]>([]);
  /** 다음 요청을 고르고 있거나 안내가 떠 있다 — 끝날 때까지 다음 요청을 고르지 않는다. */
  const activeRef = useRef(false);
  /** 안내가 닫힌 뒤 다음 요청을 고른다. */
  const nextRef = useRef<() => void>(() => {});

  useEffect(() => {
    if (!notificationsSupported(window.navigator.userAgent)) return;

    let timer: ReturnType<typeof setTimeout> | null = null;
    let done = false;

    /** 요청 하나를 판단한다 — 물으면 true (안내가 닫힐 때 `next`), 아니면 false. */
    const decide = async (kind: NotificationKind): Promise<boolean> => {
      if (askedBefore(kind) || getStorageMode() !== "cloud") return false;
      if (document.querySelector('[role="alertdialog"]')) return false;
      const permission = await notificationPermission();
      if (permission === "unavailable") return false;
      // 다른 기기에서 바꾼 설정으로 판단한다 (끈 알림은 묻지 않는다).
      await syncNotificationSettings();
      if (done) return false;
      const decision = askDecision(permission, currentNotificationSettings()[kind]);
      if (decision === "wait") return false;
      if (decision === "skip") {
        markAsked(kind);
        return false;
      }
      setAsk(kind);
      return true;
    };

    const next = () => {
      if (done || activeRef.current || timer) return;
      const kind = queueRef.current.shift();
      if (!kind) return;
      timer = setTimeout(() => {
        timer = null;
        activeRef.current = true;
        void decide(kind).then((asking) => {
          if (asking) return;
          activeRef.current = false;
          next();
        });
      }, PROMPT_DELAY_MS);
    };
    nextRef.current = next;

    const unsubscribe = onNotificationAskRequest((kind) => {
      if (askedBefore(kind) || queueRef.current.includes(kind)) return;
      queueRef.current.push(kind);
      next();
    });
    return () => {
      done = true;
      unsubscribe();
      if (timer) clearTimeout(timer);
    };
  }, []);

  const finish = (kind: NotificationKind) => {
    markAsked(kind);
    setAsk(null);
    activeRef.current = false;
    nextRef.current();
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
