"use client";

import { useState } from "react";
import { LegalDocumentViewer } from "@mobile/components/legal-document-viewer";
import { DeleteAccountDialog } from "@mobile/components/mobile/delete-account-dialog";
import { declineConsent, submitConsent } from "@mobile/lib/consent-client";
import { reloadApp } from "@mobile/lib/device-storage";
import type { ConsentDocument } from "@mobile/lib/legal/catalog";
import { koreanDate, type LegalDocumentId } from "@mobile/lib/legal-documents";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { useHideSplash } from "@mobile/lib/native/splash";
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
import { Checkbox } from "@mobile/seed-design/ui/checkbox";
import { m } from "@seedbook/domain/copy";

/**
 * 약관·개인정보 동의 화면. 첫 가입, 기존 사용자, 약관 개정 때 모두 이 화면을 쓴다. 개정이면 바뀐
 * 문서마다 시행일과 바뀐 내용 요약을 보여 준다.
 */
export function ConsentScreen({
  newSignUp,
  documents,
}: {
  newSignUp: boolean;
  documents: readonly ConsentDocument[];
}) {
  useCopyVersion();
  useHideSplash();
  const [checked, setChecked] = useState<ReadonlySet<string>>(new Set());
  const [pending, setPending] = useState<"agree" | "decline" | null>(null);
  const [failed, setFailed] = useState(false);
  const [declineOpen, setDeclineOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  // 사이트 페이지로 나가지 않고 이 화면 위에서 문서를 본다 (닫으면 체크 상태·스크롤이 그대로다).
  const [viewing, setViewing] = useState<LegalDocumentId | null>(null);

  const allChecked = documents.every(({ document }) => checked.has(document));
  const revised = documents.some(({ change }) => change !== null);

  const toggle = (id: string, next: boolean) => {
    const updated = new Set(checked);
    if (next) updated.add(id);
    else updated.delete(id);
    setChecked(updated);
  };

  const agree = async () => {
    setPending("agree");
    setFailed(false);
    if ((await submitConsent(documents)) === "failed") {
      setPending(null);
      setFailed(true);
      return;
    }
    // 동의 전에는 서버가 데이터를 주지 않았으므로 처음부터 다시 불러온다 (개정됐으면 다시 묻는다).
    await reloadApp();
  };

  const decline = async () => {
    setPending("decline");
    setFailed(false);
    if (!(await declineConsent())) {
      setPending(null);
      setDeclineOpen(false);
      setFailed(true);
      return;
    }
    await signOutAndReload();
  };

  return (
    <main className="bg-bg-layer-default text-fg-neutral flex h-dvh w-full flex-col overflow-y-auto px-x6 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col gap-x8 pt-x16 pb-x6">
        <div className="flex flex-col gap-x2">
          <h1 className="t8-bold">
            {revised ? m.common_consent_title_revised() : m.common_consent_title()}
          </h1>
          <p className="t5-regular text-fg-neutral-muted break-keep">
            {revised ? m.common_consent_description_revised() : m.common_consent_description()}
          </p>
        </div>

        <div className="flex flex-col gap-x4">
          <Checkbox
            label={m.common_consent_agree_all()}
            size="large"
            weight="bold"
            tone="neutral"
            checked={allChecked}
            onCheckedChange={(next) =>
              setChecked(next ? new Set(documents.map(({ document }) => document)) : new Set())
            }
          />
          <div className="border-stroke-neutral-subtle border-t" />
          {documents.map(({ document, title, change }) => (
            <div key={document} className="flex flex-col gap-x1">
              <div className="flex items-center justify-between gap-x2">
                <Checkbox
                  label={m.common_consent_agree_document({ title })}
                  size="large"
                  tone="neutral"
                  checked={checked.has(document)}
                  onCheckedChange={(next) => toggle(document, next)}
                />
                <ActionButton
                  variant="ghost"
                  size="small"
                  color="fg.neutralSubtle"
                  fontWeight="regular"
                  bleedX="asPadding"
                  aria-label={m.common_consent_view_document_label({ title })}
                  onClick={() => setViewing(document)}
                  className="shrink-0"
                >
                  {/* SEED 버튼은 text-decoration 을 지워 밑줄은 글자에 단다. */}
                  <span className="underline underline-offset-4">
                    {m.common_consent_view_document()}
                  </span>
                </ActionButton>
              </div>
              {change && (
                <p className="t4-regular text-fg-neutral-muted break-keep pl-x8">
                  {[
                    m.common_consent_change_date({ date: koreanDate(change.effectiveDate) }),
                    change.summary,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              )}
            </div>
          ))}
        </div>

        <div className="mt-auto flex flex-col gap-x2">
          {failed && (
            <div role="alert" className="pb-x2">
              <Callout tone="neutral" description={m.error_action_failed()} />
            </div>
          )}
          <ActionButton
            variant="neutralSolid"
            size="large"
            disabled={!allChecked || pending === "decline"}
            loading={pending === "agree"}
            onClick={agree}
          >
            {m.common_consent_agree()}
          </ActionButton>
          <ActionButton
            variant="ghost"
            size="large"
            disabled={pending !== null}
            onClick={() => setDeclineOpen(true)}
          >
            {m.common_consent_decline()}
          </ActionButton>
          {!newSignUp && (
            <ActionButton
              variant="ghost"
              size="small"
              color="fg.neutralMuted"
              disabled={pending !== null}
              onClick={() => setDeleteOpen(true)}
            >
              {m.common_consent_delete_account()}
            </ActionButton>
          )}
        </div>
      </div>

      <AlertDialogRoot
        open={declineOpen}
        onOpenChange={(open) => {
          if (pending === null) setDeclineOpen(open);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{m.common_consent_decline_title()}</AlertDialogTitle>
            <AlertDialogDescription>
              {newSignUp
                ? m.common_consent_decline_new_sign_up()
                : m.common_consent_decline_existing()}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <div className="flex w-full gap-x2">
              <AlertDialogAction
                variant="neutralWeak"
                size="large"
                flexGrow
                disabled={pending !== null}
              >
                {m.common_cancel()}
              </AlertDialogAction>
              <ActionButton
                variant="criticalSolid"
                size="large"
                flexGrow
                loading={pending === "decline"}
                onClick={decline}
              >
                {newSignUp
                  ? m.common_consent_decline_cancel_sign_up()
                  : m.common_consent_decline_leave()}
              </ActionButton>
            </div>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialogRoot>
      <DeleteAccountDialog open={deleteOpen} onOpenChange={setDeleteOpen} />
      {viewing && <LegalDocumentViewer document={viewing} onClose={() => setViewing(null)} />}
    </main>
  );
}
