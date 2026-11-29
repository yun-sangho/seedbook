"use client";

import { useState } from "react";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import {
  BottomSheetBody,
  BottomSheetContent,
  BottomSheetFooter,
  BottomSheetRoot,
} from "@mobile/seed-design/ui/bottom-sheet";
import { Checkmark } from "@mobile/seed-design/ui/checkbox";
import { List, ListCheckItem, ListDivider } from "@mobile/seed-design/ui/list";

/**
 * 리밸런싱을 시작하기 전에 확인받는 것. 셋 다 동의해야 시작할 수 있다 — 투자 권유가 아니라는 것,
 * 씨드북이 매매하지 않는다는 것, 수수료·세금은 계산에 없다는 것.
 */
export const START_AGREEMENTS = [
  "사전에 입력한 기준으로 계산한 결과예요. 특정 종목, 매매 추천이 아니에요.",
  "실제로 주식을 거래하지 않아요. 매매는 증권사에서 직접 해요.",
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
          {/* SEED 체크 목록 — 모두 동의, 구분선, 항목. 목록 행의 좌우 여백만큼 당겨 시트 제목과
              체크를 같은 선에 맞추고 (SEED 테마에 음수 여백 유틸리티가 없어 토큰으로 계산한다), 문장은 낱말 단위로 줄을 바꾼다. */}
          <div className="mx-[calc(var(--seed-dimension-x4)*-1)] break-keep">
            <List as="fieldset" aria-label="시작 전 동의">
              <ListCheckItem
                title="모두 동의"
                prefix={<Checkmark tone="neutral" size="large" />}
                checked={allAgreed}
                onCheckedChange={(next) =>
                  setAgreed(next ? new Set(START_AGREEMENTS.map((_, i) => i)) : new Set())
                }
              />
              <ListDivider />
              {START_AGREEMENTS.map((text, i) => (
                <ListCheckItem
                  key={text}
                  title={text}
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
            시작
          </ActionButton>
        </BottomSheetFooter>
      </BottomSheetContent>
    </BottomSheetRoot>
  );
}
