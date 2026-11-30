"use client";

import { markCopyValue, splitMarkedCopy } from "@mobile/lib/copy-marks";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import {
  BottomSheetBody,
  BottomSheetContent,
  BottomSheetFooter,
  BottomSheetRoot,
} from "@mobile/seed-design/ui/bottom-sheet";
import { m } from "@seedbook/domain/copy";

export interface AccountMove {
  accountId: string;
  accountName: string;
  fromPortfolioName: string;
}

/**
 * 다른 포트폴리오에 연결된 계좌를 이 포트폴리오로 옮기기 전에 확인한다.
 * 한 계좌는 하나의 포트폴리오에만 연결되므로, 옮기면 기존 연결이 풀린다.
 */
export function MoveAccountSheet({
  move,
  toPortfolioName,
  onConfirm,
  onClose,
}: {
  move: AccountMove | null;
  toPortfolioName: string;
  onConfirm: (accountId: string) => void;
  onClose: () => void;
}) {
  useCopyVersion();
  return (
    <BottomSheetRoot open={move !== null} onOpenChange={(open) => !open && onClose()}>
      <BottomSheetContent title={m.portfolios_move_title()} showHandle>
        <BottomSheetBody>
          {move && (
            <p className="t4-regular text-fg-neutral-subtle">
              {splitMarkedCopy(
                m.portfolios_move_linked_now({
                  account: markCopyValue(move.accountName),
                  portfolio: markCopyValue(move.fromPortfolioName),
                })
              ).map((part, i) =>
                part.marked ? (
                  // biome-ignore lint/suspicious/noArrayIndexKey: 한 문장을 나눈 조각 — 순서가 바뀌지 않는다
                  <span key={i} className="text-fg-neutral font-bold">
                    {part.text}
                  </span>
                ) : (
                  part.text
                )
              )}{" "}
              {m.portfolios_move_unlinked_after({
                target: toPortfolioName || m.portfolios_move_this_portfolio(),
                portfolio: move.fromPortfolioName,
              })}
            </p>
          )}
        </BottomSheetBody>
        <BottomSheetFooter>
          <div className="flex w-full gap-x2">
            <ActionButton variant="neutralWeak" size="large" flexGrow onClick={onClose}>
              {m.common_cancel()}
            </ActionButton>
            <ActionButton
              size="large"
              flexGrow
              onClick={() => {
                if (move) onConfirm(move.accountId);
                onClose();
              }}
            >
              {m.portfolios_move_confirm()}
            </ActionButton>
          </div>
        </BottomSheetFooter>
      </BottomSheetContent>
    </BottomSheetRoot>
  );
}
