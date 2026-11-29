"use client";

import { useState } from "react";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import {
  BottomSheetBody,
  BottomSheetContent,
  BottomSheetFooter,
  BottomSheetRoot,
} from "@mobile/seed-design/ui/bottom-sheet";
import { Checkbox } from "@mobile/seed-design/ui/checkbox";

/**
 * 리밸런싱을 시작하기 전에 확인받는 것. 셋 다 동의해야 시작할 수 있다 — 투자 권유가 아니라는 것,
 * 씨드북이 매매하지 않는다는 것, 수수료·세금은 계산에 없다는 것.
 */
export const START_AGREEMENTS = [
  "내가 정한 기준으로 계산한 결과예요. 씨드북의 추천이 아니에요.",
  "씨드북은 주식을 사고팔지 않아요. 매매는 증권사에서 직접 해요.",
  "수수료·세금 때문에 실제 거래 가능 금액이 달라질 수 있어요.",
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
        title="리밸런싱을 시작할까요?"
        description="아래 내용을 확인하고 동의해 주세요."
        showHandle
      >
        <BottomSheetBody>
          <div className="flex flex-col gap-x4">
            <Checkbox
              label="모두 동의"
              size="large"
              weight="bold"
              tone="neutral"
              checked={allAgreed}
              onCheckedChange={(next) =>
                setAgreed(next ? new Set(START_AGREEMENTS.map((_, i) => i)) : new Set())
              }
            />
            <div className="border-stroke-neutral-subtle border-t" />
            {START_AGREEMENTS.map((text, i) => (
              <Checkbox
                key={text}
                label={<span className="break-keep">{text}</span>}
                size="large"
                tone="neutral"
                checked={agreed.has(i)}
                onCheckedChange={(next) => toggle(i, next)}
              />
            ))}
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
            시작
          </ActionButton>
        </BottomSheetFooter>
      </BottomSheetContent>
    </BottomSheetRoot>
  );
}
