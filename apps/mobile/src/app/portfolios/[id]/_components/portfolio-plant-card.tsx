"use client";

import { useState } from "react";
import { kstDay } from "@mobile/features/garden/utils/basket";
import type { PlantProgress } from "@mobile/features/portfolio/types/types";
import {
  WISH_MAX_LENGTH,
  wishError,
  wishHistoryNewestFirst,
} from "@mobile/features/portfolio/utils/plant-season";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import {
  BottomSheetBody,
  BottomSheetContent,
  BottomSheetFooter,
  BottomSheetRoot,
} from "@mobile/seed-design/ui/bottom-sheet";
import { TextField, TextFieldInput } from "@mobile/seed-design/ui/text-field";
import { m } from "@seedbook/domain/copy";

/**
 * 진행 상황 탭의 지금 목표에서 누를 수 있는 것 — 목표(열매 목표) 정하기, 리밸런싱 보기, 수확, 씨앗 심기(종류·목표·소원),
 * 소원 고치기(이력 보기). 목표 정하기·씨앗 심기는 화면(`goals/_components/goal-form-mobile.tsx`), 소원은 이 시트.
 */
export type PlantRowAction = "goal" | "rebalance" | "harvest" | "season" | "wish";

/**
 * 소원 고치기 시트 — 지금 소원을 고치고(비우면 지운 것), 그 아래 고친 이력을 최근이 앞으로 보여 준다.
 * 이력이 생기기 전에 정한 소원은 날짜 대신 "처음".
 */
export function EditPlantWishSheet({
  open,
  onOpenChange,
  progress,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  progress: Pick<PlantProgress, "wish" | "wishHistory">;
  onSave: (wish: string) => void;
}) {
  useCopyVersion();
  const [wish, setWish] = useState(progress.wish);
  const invalid = wishError(wish) !== null;
  const history = wishHistoryNewestFirst(progress);

  const save = () => {
    onSave(wish.trim());
    onOpenChange(false);
  };

  return (
    <BottomSheetRoot open={open} onOpenChange={onOpenChange}>
      <BottomSheetContent title={m.portfolios_wish_sheet_title()} showHandle>
        <BottomSheetBody>
          <TextField
            value={wish}
            onValueChange={({ value }) => setWish(value)}
            description={m.portfolios_wish_sheet_description()}
            maxGraphemeCount={WISH_MAX_LENGTH}
            invalid={invalid}
          >
            <TextFieldInput
              aria-label={m.portfolios_wish_sheet_input_label()}
              placeholder={m.portfolios_wish_sheet_placeholder()}
              maxLength={WISH_MAX_LENGTH}
              autoFocus
            />
          </TextField>
          {history.length > 0 && (
            <section className="pt-x5 pb-x2">
              <h3 className="t4-bold pb-x2">{m.portfolios_wish_sheet_history()}</h3>
              <ul className="flex flex-col gap-x2">
                {history.map((entry, i) => (
                  <li
                    // 같은 소원·날짜가 겹칠 수 있어 순서로 구분한다 (목록은 바뀌지 않는다).
                    // biome-ignore lint/suspicious/noArrayIndexKey: 이력은 읽기 전용 목록
                    key={i}
                    className="t3-regular flex gap-x3"
                  >
                    <span className="text-fg-neutral-subtle shrink-0 tabular-nums">
                      {entry.at === null
                        ? m.portfolios_wish_sheet_history_first()
                        : kstDay(entry.at)}
                    </span>
                    <span
                      className={`min-w-0 break-words ${entry.wish ? "" : "text-fg-neutral-subtle"}`}
                    >
                      {entry.wish || m.portfolios_wish_sheet_history_cleared()}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </BottomSheetBody>
        <BottomSheetFooter>
          <ActionButton size="large" className="w-full" disabled={invalid} onClick={save}>
            {m.portfolios_wish_sheet_save()}
          </ActionButton>
        </BottomSheetFooter>
      </BottomSheetContent>
    </BottomSheetRoot>
  );
}
