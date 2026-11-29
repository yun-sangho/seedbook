"use client";

import { useState } from "react";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import {
  BottomSheetBody,
  BottomSheetContent,
  BottomSheetFooter,
  BottomSheetRoot,
} from "@mobile/seed-design/ui/bottom-sheet";
import { Checkmark } from "@mobile/seed-design/ui/checkbox";
import { List, ListCheckItem, ListDivider } from "@mobile/seed-design/ui/list";
import { m } from "@seedbook/domain/copy";

/**
 * 리밸런싱을 시작하기 전에 확인받는 것. 셋 다 동의해야 시작할 수 있다 — 투자 권유가 아니라는 것,
 * 씨드북이 매매하지 않는다는 것, 수수료·세금은 계산에 없다는 것.
 */
export const START_AGREEMENTS = [
  { key: "not-advice", text: m.rebalancing_start_agree_not_advice },
  { key: "no-real-trades", text: m.rebalancing_start_agree_no_real_trades },
  { key: "fees", text: m.rebalancing_start_agree_fees },
] as const;

/**
 * "리밸런싱 시작" 확인 시트. 열 때마다 동의를 처음부터 받는다.
 */
export function StartRebalancingSheet({
  open,
  onOpenChange,
  onStart,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onStart: () => void;
}) {
  useCopyVersion();
  const [agreed, setAgreed] = useState<ReadonlySet<number>>(new Set());
  const allAgreed = agreed.size === START_AGREEMENTS.length;
  const toggle = (index: number, next: boolean) =>
    setAgreed((prev) => {
      const set = new Set(prev);
      if (next) set.add(index);
      else set.delete(index);
      return set;
    });

  return (
    <BottomSheetRoot
      open={open}
      onOpenChange={(next) => {
        if (!next) setAgreed(new Set());
        onOpenChange(next);
      }}
    >
      <BottomSheetContent
        title={m.rebalancing_start_title()}
        description={m.rebalancing_start_description()}
        showHandle
      >
        <BottomSheetBody>
          {/* SEED 체크 목록 — 모두 동의, 구분선, 항목. 목록 행의 좌우 여백만큼 당겨 시트 제목과 체크를
              같은 선에 맞추고, 문장은 낱말 단위로 줄을 바꾼다. */}
          {/* seed-ignore: SEED 테마에 음수 여백 유틸리티가 없어(-mx-x4 는 CSS 가 안 나온다) x4 토큰으로 계산한다 */}
          <div className="mx-[calc(var(--seed-dimension-x4)*-1)] break-keep">
            <List as="fieldset" aria-label={m.rebalancing_start_agreements_label()}>
              <ListCheckItem
                title={m.rebalancing_start_agree_all()}
                prefix={<Checkmark tone="neutral" size="large" />}
                checked={allAgreed}
                onCheckedChange={(next) =>
                  setAgreed(next ? new Set(START_AGREEMENTS.map((_, i) => i)) : new Set())
                }
              />
              <ListDivider />
              {START_AGREEMENTS.map(({ key, text }, i) => (
                <ListCheckItem
                  key={key}
                  title={text()}
                  // 두 줄 문장 — 체크를 가운데가 아니라 첫 줄에 맞춘다.
                  alignItems="flex-start"
                  prefix={<Checkmark tone="neutral" size="large" />}
                  checked={agreed.has(i)}
                  onCheckedChange={(next) => toggle(i, next)}
                />
              ))}
            </List>
          </div>
        </BottomSheetBody>
        <BottomSheetFooter>
          <ActionButton
            size="large"
            className="w-full"
            disabled={!allAgreed}
            onClick={() => {
              setAgreed(new Set());
              onStart();
            }}
          >
            {m.rebalancing_start_confirm()}
          </ActionButton>
        </BottomSheetFooter>
      </BottomSheetContent>
    </BottomSheetRoot>
  );
}
