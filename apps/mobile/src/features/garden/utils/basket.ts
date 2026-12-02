import type { GoalItem, PortfolioItem } from "@mobile/features/portfolio/types/types";
import { currentWishOf } from "@mobile/features/portfolio/utils/goal-progress";
import { numberToKorean } from "@mobile/utils/number-format";
import { m } from "@seedbook/domain/copy";
import { kstDateString } from "@seedbook/domain/kst";
import type { PlantKind } from "../plant-3d/plant-options";
import { shownPlantKind } from "./garden-home";

/** 바구니(수확 기록)의 카드 하나. */
export interface BasketCard {
  /** 끝난 목표 id. */
  id: string;
  portfolioId: string;
  kind: PlantKind;
  /** 하고 싶은 일 (비어 있었으면 안내 문구). */
  wish: string;
  /** 어느 포트폴리오의 수확 (몇 번째인지는 세지 않는다). */
  source: string;
  /** 첫 단계 목표를 이룬 날 ~ 수확한 날 (KST). */
  period: string;
  /** 이룬 최종 목표 금액 (만원 단위). */
  goal: string;
  /** 하고 싶은 일을 "했어요" 한 날 (KST). 아직이면 null. */
  doneOn: string | null;
}

/** KST 날짜 "YYYY.MM.DD". */
export function kstDay(iso: string): string {
  return kstDateString(new Date(iso)).replace(/-/g, ".");
}

/** 바구니 — 끝난(수확한) 목표. 최근 수확이 앞. */
export function basketCards(
  portfolios: readonly Pick<PortfolioItem, "id" | "name" | "goals">[]
): BasketCard[] {
  return portfolios
    .flatMap((p) =>
      p.goals
        .filter((g): g is GoalItem & { endedAt: string } => g.endedAt !== null)
        .map((g) => ({ portfolio: p, goal: g }))
    )
    .sort((a, b) => Date.parse(b.goal.endedAt) - Date.parse(a.goal.endedAt))
    .map(({ portfolio, goal }) => {
      const start = goal.startedAt ?? goal.stages[0]?.reachedAt ?? goal.endedAt;
      const wish = currentWishOf(goal);
      return {
        id: goal.id,
        portfolioId: portfolio.id,
        kind: shownPlantKind(goal.plantKind, portfolio.id),
        wish: wish?.text || m.home_basket_no_wish(),
        source: portfolio.name || m.home_garden_unnamed_portfolio(),
        period: `${kstDay(start)} ~ ${kstDay(goal.endedAt)}`,
        goal: numberToKorean(goal.stages.at(-1)?.amount ?? 0),
        doneOn: wish?.doneAt ? kstDay(wish.doneAt) : null,
      };
    });
}
