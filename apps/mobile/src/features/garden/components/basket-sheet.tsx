"use client";

import { useMemo } from "react";
import { usePortfolioStore } from "@mobile/features/portfolio/stores/portfolio-store";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import {
  BottomSheetBody,
  BottomSheetContent,
  BottomSheetRoot,
} from "@mobile/seed-design/ui/bottom-sheet";
import { m } from "@seedbook/domain/copy";
import { type BasketCard, basketCards } from "../utils/basket";
import { PlantAvatar } from "./plant-avatar";

/**
 * 바구니 — 수확마다 카드 하나: 식물(꽃·열매), 하고 싶은 일, 걸린 기간, 이룬 목표.
 * 하고 싶은 일을 해냈으면 "했어요" 로 날짜를 남긴다 (다시 누르면 취소).
 */
export function BasketSheet({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const copyVersion = useCopyVersion();
  const portfolios = usePortfolioStore((s) => s.portfolios);
  const toggleDone = usePortfolioStore((s) => s.toggleWishDone);
  // 카드에 카탈로그 문구(하고 싶은 일 없음·이름 없는 포트폴리오)가 들어가 문구가 바뀌면 다시 만든다.
  // biome-ignore lint/correctness/useExhaustiveDependencies: copyVersion 은 받은 문구로 다시 만들기 위한 의존성
  const cards = useMemo(() => basketCards(portfolios), [copyVersion, portfolios]);
  return (
    <BottomSheetRoot open={open} onOpenChange={onOpenChange}>
      <BottomSheetContent title={m.home_basket_title()} showHandle>
        <BottomSheetBody>
          {cards.length === 0 ? (
            <p className="t4-regular text-fg-neutral-subtle py-x6 text-center">
              {m.home_basket_empty()}
            </p>
          ) : (
            <ul className="flex flex-col gap-x3 pb-x4">
              {cards.map((card) => (
                <BasketCardItem
                  key={card.id}
                  card={card}
                  onToggleDone={() => toggleDone(card.portfolioId, card.id)}
                />
              ))}
            </ul>
          )}
        </BottomSheetBody>
      </BottomSheetContent>
    </BottomSheetRoot>
  );
}

function BasketCardItem({ card, onToggleDone }: { card: BasketCard; onToggleDone: () => void }) {
  return (
    <li className="border-stroke-neutral-muted rounded-r3 flex gap-x3 border p-x4">
      <span className="shrink-0">
        <PlantAvatar stage="bloom" kind={card.kind} ripe size={56} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="t5-bold break-words">{card.wish}</p>
        <p className="t3-regular text-fg-neutral-subtle mt-x1">{card.source}</p>
        <p className="t3-regular text-fg-neutral-subtle tabular-nums">{card.period}</p>
        <p className="t3-regular text-fg-neutral-muted mt-x1 tabular-nums">
          {m.home_basket_goal({ amount: card.goal })}
        </p>
        <div className="mt-x3">
          <ActionButton
            variant={card.doneOn === null ? "neutralWeak" : "neutralSolid"}
            size="xsmall"
            onClick={onToggleDone}
            aria-pressed={card.doneOn !== null}
            aria-label={m.home_basket_done_label({ wish: card.wish })}
          >
            {card.doneOn === null
              ? m.home_basket_done()
              : m.home_basket_done_on({ date: card.doneOn })}
          </ActionButton>
        </div>
      </div>
    </li>
  );
}
