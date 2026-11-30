"use client";

import { useMemo, useState } from "react";
import { profitToneClass } from "@mobile/components/mobile/profit-tone";
import { Plant3DView } from "@mobile/features/garden/components/plant-3d-view";
import { gardenPlantOptions } from "@mobile/features/garden/utils/garden-home";
import type { AccountsSummary } from "@mobile/features/investments/utils/summarize-accounts";
import { PortfolioPlantAvatar } from "@mobile/features/portfolio/components/portfolio-plant-avatar";
import type { PortfolioItem } from "@mobile/features/portfolio/types/types";
import type { PortfolioPlantView } from "@mobile/features/portfolio/utils/portfolio-plant-view";
import { useCopyVersion } from "@mobile/lib/live-copy";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@mobile/seed-design/ui/accordion";
import { formatReturnRate, formatWithCommas, numberToKorean } from "@mobile/utils/number-format";
import { formatProfitWon } from "@mobile/utils/profit-color";
import { VisuallyHidden } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";

/** 펼침 항목 하나의 값 (SEED Accordion 은 항목을 값으로 연다). */
const PLANT_ITEM = "plant";

/**
 * 포트폴리오 상세 맨 위 — 2D 식물과 연결 계좌 합계. 누르면 그 아래로 같은 식물의 3D 가 펼쳐지고 다시 누르면
 * 접힌다 (기본 접힘, 펼침은 이 화면 안에서만). 3D 는 처음 펼칠 때 그리기 시작한다 — 접힌 채로 three.js 를
 * 돌리지 않는다.
 */
export function PortfolioSummaryHeader({
  portfolio,
  plant,
  linkedCount,
  linkedTotals,
}: {
  portfolio: PortfolioItem;
  plant: PortfolioPlantView;
  linkedCount: number;
  linkedTotals: AccountsSummary;
}) {
  useCopyVersion();
  const [open, setOpen] = useState<string[]>([]);
  const [drawn, setDrawn] = useState(false);
  const options = useMemo(() => gardenPlantOptions(plant), [plant]);

  return (
    <Accordion
      values={open}
      onValuesChange={(values) => {
        setOpen(values);
        if (values.length > 0) setDrawn(true);
      }}
    >
      <AccordionItem value={PLANT_ITEM}>
        <AccordionTrigger
          prefix={
            <PortfolioPlantAvatar
              portfolio={portfolio}
              size={64}
              needsRebalance={plant.rebalancing === "needs-rebalancing"}
              rain={plant.rain}
            />
          }
          title={
            // 계좌 상세와 같은 모양 (1원 단위 + 만원 단위 보조) — 이 포트폴리오에 연결된 계좌만 합친다.
            <span className="flex flex-wrap items-baseline gap-x-x2">
              <span className="t8-bold tabular-nums">
                {m.portfolios_detail_total_won({
                  amount: formatWithCommas(Math.round(linkedTotals.current)),
                })}
              </span>
              <span className="t3-regular text-fg-neutral-subtle tabular-nums">
                {numberToKorean(linkedTotals.current) || m.common_zero_won()}
              </span>
            </span>
          }
          description={
            <>
              {linkedCount > 0 ? (
                <>
                  <span
                    className={`t4-medium block tabular-nums ${profitToneClass(linkedTotals.profit)}`}
                  >
                    {formatProfitWon(linkedTotals.profit)} (
                    {formatReturnRate(linkedTotals.returnRate)})
                  </span>
                  <span className="t3-regular block">
                    {m.portfolios_detail_principal_line({
                      amount: formatWithCommas(linkedTotals.initial),
                      count: linkedCount,
                    })}
                  </span>
                </>
              ) : (
                <span className="t3-regular block">
                  {m.portfolios_detail_no_linked_account_hint()}
                </span>
              )}
              <VisuallyHidden>{m.portfolios_detail_plant_3d_toggle()}</VisuallyHidden>
            </>
          }
        />
        <AccordionContent>
          <div className="px-x4 pb-x3">
            {drawn && <Plant3DView id={plant.portfolioId} options={options} />}
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
