"use client";

import { useCallback, useEffect, useState } from "react";
import { useAppleSignInEnabled } from "@mobile/components/apple-sign-in-button";
import { authClient } from "@mobile/lib/auth-client";
import { getDeviceStorage } from "@mobile/lib/device-storage";
import { forgetLastLoginMethod, type SocialProvider } from "@mobile/lib/last-login-method";
import { useCopyVersion } from "@mobile/lib/live-copy";
import {
  type LinkedAccount,
  type LinkResultParams,
  LOGIN_METHODS_PATH,
  type LoginMethodRow,
  linkCallbackURLs,
  linkResultFrom,
  linkResultMessage,
  loginMethodRows,
  unlinkErrorMessage,
} from "@mobile/lib/login-methods";
import { saveAppleAuthorization } from "@mobile/lib/native/apple-token";
import {
  allowsWebOAuth,
  canSignInWith,
  hasNativeLoginPlugin,
  type NativeSignInResult,
  signInNatively,
} from "@mobile/lib/native/social-login";
import { signOutAndReload } from "@mobile/lib/sign-out";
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
import { Callout } from "@mobile/seed-design/ui/callout";
import { List, ListItem } from "@mobile/seed-design/ui/list";
import { ProgressCircle } from "@mobile/seed-design/ui/progress-circle";
import { m } from "@seedbook/domain/copy";

type Notice = { tone: "positive" | "neutral"; text: string };

/** 해제 확인. 거절되면 같은 다이얼로그가 이유(재로그인 필요 등)로 바뀐다. */
type UnlinkDialog =
  | { kind: "closed" }
  | { kind: "confirm"; row: LoginMethodRow; pending: boolean }
  | { kind: "failed"; code: string | undefined };

type ApiResult<T> = { data?: T | null; error?: { code?: string } | null } | null | undefined;

function rowDetail(row: LoginMethodRow): string {
  if (!row.accountRowId) return m.settings_login_not_linked();
  return row.canUnlink ? m.settings_login_linked() : m.settings_login_linked_only_method();
}

/**
 * 설정 → 로그인 수단. 이 계정에 연결된 카카오·Apple 을 보여 주고 다른 수단을 연결·해제한다
 * (`lib/login-methods.ts`). 연결은 제공자 화면을 다녀오는 왕복이라 결과는 돌아온 주소로 안내한다.
 */
export function LoginMethodsMobile({
  returnParams,
  onReturnParamsShown,
}: {
  /** 연결하고 돌아온 주소의 쿼리 (스택 activity params). */
  returnParams: LinkResultParams;
  /** 안내를 띄운 뒤 주소에서 결과를 지운다 — 새로고침해도 다시 나오지 않게. */
  onReturnParamsShown: () => void;
}) {
  useCopyVersion();
  const appleEnabled = useAppleSignInEnabled();
  const [accounts, setAccounts] = useState<LinkedAccount[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [returnResult] = useState(() => linkResultFrom(returnParams));
  const [notice, setNotice] = useState<Notice | null>(() =>
    returnResult ? linkResultMessage(returnResult) : null
  );
  const [linking, setLinking] = useState<SocialProvider | null>(null);
  const [dialog, setDialog] = useState<UnlinkDialog>({ kind: "closed" });

  useEffect(() => {
    if (returnResult) onReturnParamsShown();
  }, [returnResult, onReturnParamsShown]);

  // 제공자 화면에서 뒤로가기로 돌아오면 (bfcache) 떠날 때의 진행 상태가 남아 있다.
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) setLinking(null);
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  const loadAccounts = useCallback(async () => {
    try {
      const response: ApiResult<LinkedAccount[]> = await authClient.listAccounts();
      if (response?.data && !response.error) {
        setAccounts(response.data);
        setLoadFailed(false);
        return;
      }
    } catch {
      // 아래에서 실패로 알린다.
    }
    setLoadFailed(true);
  }, []);

  useEffect(() => {
    void loadAccounts();
  }, [loadAccounts]);

  const link = async (provider: SocialProvider) => {
    setLinking(provider);
    setNotice(null);
    // 네이티브 앱: 카카오 SDK·Sign in with Apple 의 ID 토큰으로 이 화면에서 바로 연결한다.
    const native = hasNativeLoginPlugin(provider) ? await signInNatively(provider) : null;
    if (native) {
      await linkNatively(provider, native);
      return;
    }
    // 번들 앱은 웹 OAuth 로 앱 밖(Safari)에 나가지 않는다 (`allowsWebOAuth`).
    if (!allowsWebOAuth()) {
      setLinking(null);
      setNotice(linkResultMessage({ provider, error: "unknown" }));
      return;
    }
    try {
      // 성공하면 클라이언트가 제공자 화면으로 이동한다 — 진행 상태를 유지한다.
      const response: ApiResult<unknown> = await authClient.linkSocial({
        provider,
        ...linkCallbackURLs(LOGIN_METHODS_PATH, provider),
      });
      if (!response?.error) return;
    } catch {
      // 아래에서 실패로 알린다.
    }
    setLinking(null);
    setNotice(linkResultMessage({ provider, error: "unknown" }));
  };

  const linkNatively = async (provider: SocialProvider, native: NativeSignInResult) => {
    let error: string | null = "unknown";
    if (native.status === "cancelled") error = "user_cancelled_authorize";
    if (native.status === "ok") {
      try {
        const response: ApiResult<unknown> = await authClient.linkSocial({
          provider,
          idToken: native.idToken,
        });
        error = response?.error ? (response.error.code ?? "unknown").toLowerCase() : null;
        if (error === null) await saveAppleAuthorization(native);
      } catch {
        error = "unknown";
      }
    }
    setLinking(null);
    setNotice(linkResultMessage({ provider, error }));
    if (error === null) await loadAccounts();
  };

  const unlink = async (row: LoginMethodRow) => {
    if (!row.accountRowId) return;
    setDialog({ kind: "confirm", row, pending: true });
    let code: string | undefined;
    try {
      const response: ApiResult<unknown> = await authClient.unlinkAccount({
        accountId: row.accountRowId,
      });
      if (!response?.error) {
        // 이 기기의 "최근에 …로 로그인했어요" 가 더는 이 계정으로 들어올 수 없는 수단을 가리키지 않게 한다.
        forgetLastLoginMethod(getDeviceStorage(), row.provider);
        setDialog({ kind: "closed" });
        setNotice({ tone: "neutral", text: m.settings_login_unlinked({ provider: row.label }) });
        await loadAccounts();
        return;
      }
      code = response.error.code;
    } catch {
      code = undefined;
    }
    setDialog({ kind: "failed", code });
  };

  const signInAgain = signOutAndReload;

  const rows = accounts
    ? loginMethodRows(accounts, { appleEnabled, available: canSignInWith })
    : [];

  return (
    <div className="flex flex-col gap-x4 pb-x6">
      <p className="t4-regular text-fg-neutral-muted px-x4 pt-x4 break-keep">
        {m.settings_login_intro()}
      </p>

      {notice && (
        <div role="status" className="px-x4">
          <Callout tone={notice.tone} description={notice.text} />
        </div>
      )}

      {accounts === null && !loadFailed && (
        <div className="flex justify-center py-x6">
          <ProgressCircle size="24" aria-label={m.settings_login_loading()} />
        </div>
      )}

      {loadFailed && (
        <div role="alert" className="flex flex-col gap-x2 px-x4">
          <Callout tone="neutral" description={m.settings_login_load_failed()} />
          <ActionButton variant="neutralWeak" size="medium" onClick={() => void loadAccounts()}>
            {m.common_retry()}
          </ActionButton>
        </div>
      )}

      {accounts !== null && (
        <List>
          {rows.map((row) => (
            <ListItem
              key={row.provider}
              title={row.label}
              detail={rowDetail(row)}
              suffix={
                row.accountRowId ? (
                  row.canUnlink && (
                    <ActionButton
                      variant="neutralWeak"
                      size="small"
                      aria-label={m.settings_login_unlink_label({ provider: row.label })}
                      onClick={() => setDialog({ kind: "confirm", row, pending: false })}
                    >
                      {m.settings_login_unlink()}
                    </ActionButton>
                  )
                ) : (
                  <ActionButton
                    variant="neutralSolid"
                    size="small"
                    aria-label={m.settings_login_link_label({ provider: row.label })}
                    loading={linking === row.provider}
                    disabled={linking !== null && linking !== row.provider}
                    onClick={() => link(row.provider)}
                  >
                    {m.settings_login_link()}
                  </ActionButton>
                )
              }
            />
          ))}
        </List>
      )}

      <AlertDialogRoot
        open={dialog.kind !== "closed"}
        onOpenChange={(open) => {
          if (!open && !(dialog.kind === "confirm" && dialog.pending))
            setDialog({ kind: "closed" });
        }}
      >
        <AlertDialogContent>
          {dialog.kind === "confirm" && (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  {m.settings_login_unlink_confirm_title({ provider: dialog.row.label })}
                </AlertDialogTitle>
                <AlertDialogDescription>
                  {m.settings_login_unlink_confirm_description({ provider: dialog.row.label })}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <div className="flex w-full gap-x2">
                  <AlertDialogAction
                    variant="neutralWeak"
                    size="large"
                    flexGrow
                    disabled={dialog.pending}
                  >
                    {m.common_cancel()}
                  </AlertDialogAction>
                  <ActionButton
                    variant="criticalSolid"
                    size="large"
                    flexGrow
                    loading={dialog.pending}
                    onClick={() => unlink(dialog.row)}
                  >
                    {m.settings_login_unlink_confirm()}
                  </ActionButton>
                </div>
              </AlertDialogFooter>
            </>
          )}
          {dialog.kind === "failed" && (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  {dialog.code === "SESSION_NOT_FRESH"
                    ? m.settings_login_reauth_title()
                    : m.settings_login_unlink_failed_title()}
                </AlertDialogTitle>
                <AlertDialogDescription>{unlinkErrorMessage(dialog.code)}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <div className="flex w-full gap-x2">
                  <AlertDialogAction variant="neutralWeak" size="large" flexGrow>
                    {m.common_close()}
                  </AlertDialogAction>
                  {dialog.code === "SESSION_NOT_FRESH" && (
                    <ActionButton
                      variant="neutralSolid"
                      size="large"
                      flexGrow
                      onClick={signInAgain}
                    >
                      {m.settings_login_sign_in_again()}
                    </ActionButton>
                  )}
                </div>
              </AlertDialogFooter>
            </>
          )}
        </AlertDialogContent>
      </AlertDialogRoot>
    </div>
  );
}
