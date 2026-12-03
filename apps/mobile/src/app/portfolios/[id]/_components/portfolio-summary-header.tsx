import { useMemo, useState } from "react";
import { IconMagnifyingglassLine } from "@karrotmarket/react-monochrome-icon";
import { profitToneClass } from "@mobile/components/mobile/profit-tone";
import { Plant3DView } from "@mobile/features/garden/components/plant-3d-view";
import { gardenPlantOptions } from "@mobile/features/garden/utils/garden-home";
import type { AccountsSummary } from "@mobile/features/investments/utils/summarize-accounts";
import { PortfolioPlantAvatar } from "@mobile/features/portfolio/components/portfolio-plant-avatar";
import type { PortfolioItem } from "@mobile/features/portfolio/types/types";
import type { PortfolioPlantView } from "@mobile/features/portfolio/utils/portfolio-plant-view";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { Accordion, AccordionContent, AccordionItem } from "@mobile/seed-design/ui/accordion";
import { formatReturnRate, formatWithCommas, numberToKorean } from "@mobile/utils/number-format";
import { formatProfitWon } from "@mobile/utils/profit-color";
import { Box, Icon, Accordion as SeedAccordion } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";

/** 펼침 항목 하나의 값 (SEED Accordion 은 항목을 값으로 연다). */
const PLANT_ITEM = "plant";

/** 아바타 오른쪽 아래 돋보기 — 누르면 식물을 크게 본다는 표시 (이름은 단추의 접근성 라벨이 말한다). */
function ZoomBadge() {
  return (
    <Box
      as="span"
      data-zoom-badge=""
      aria-hidden
      position="absolute"
      bottom={0}
      right={0}
      bleedBottom="x0_5"
      bleedRight="x0_5"
      display="flex"
      alignItems="center"
      justifyContent="center"
      padding="x1"
      borderRadius="full"
      borderWidth={1}
      borderColor="stroke.neutralSubtle"
      bg="bg.layerFloating"
      boxShadow="s1"
    >
      <Icon svg={<IconMagnifyingglassLine />} size="x3_5" color="fg.neutral" />
    </Box>
  );
}

/**
 * 포트폴리오 상세 맨 위 — 2D 식물과 연결 계좌 합계. 식물 아바타(오른쪽 아래 돋보기)를 누르면 그 아래로 같은
 * 식물의 3D 가 펼쳐지고 다시 누르면 접힌다 (기본 접힘, 펼침은 이 화면 안에서만). 3D 는 처음 펼칠 때 그리기 시작한다 — 접힌 채로 three.js 를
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
        <div className="flex items-center">
          {/* 아바타만 펼침 단추다 — 합계는 옆에 둔다 (SEED Accordion 트리거의 머리·바깥 여백을 그대로 쓴다). */}
          <SeedAccordion.Header>
            <SeedAccordion.Trigger
              aria-label={m.portfolios_detail_plant_3d_toggle()}
              className="py-x4"
            >
              <span className="relative inline-flex">
                <PortfolioPlantAvatar
                  portfolio={portfolio}
                  size={64}
                  needsRebalance={plant.rebalancing === "needs-rebalancing"}
                  rain={plant.rain}
                />
                <ZoomBadge />
              </span>
            </SeedAccordion.Trigger>
          </SeedAccordion.Header>
          <div className="flex min-w-0 flex-1 flex-col gap-x0_5 py-x4 pr-x4">
            {/* 계좌 상세와 같은 모양 (1원 단위 + 만원 단위 보조) — 이 포트폴리오에 연결된 계좌만 합친다. */}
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
            {linkedCount > 0 ? (
              <>
                <span
                  className={`t4-medium block tabular-nums ${profitToneClass(linkedTotals.profit)}`}
                >
                  {formatProfitWon(linkedTotals.profit)} (
                  {formatReturnRate(linkedTotals.returnRate)})
                </span>
                <span className="t3-regular block text-fg-neutral-subtle">
                  {m.portfolios_detail_principal_line({
                    amount: formatWithCommas(linkedTotals.initial),
                    count: linkedCount,
                  })}
                </span>
              </>
            ) : (
              <span className="t3-regular block text-fg-neutral-subtle">
                {m.portfolios_detail_no_linked_account_hint()}
              </span>
            )}
          </div>
        </div>
        <AccordionContent>
          <div className="px-x4 pb-x3">
            {drawn && <Plant3DView id={plant.portfolioId} options={options} />}
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
