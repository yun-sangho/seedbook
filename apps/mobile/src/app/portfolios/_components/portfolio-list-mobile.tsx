"use client";

import { Fragment, useMemo } from "react";
import { IconChevronRightLine, IconPlusLine } from "@karrotmarket/react-monochrome-icon";
import { HoldingsPriceAsOfBanner } from "@mobile/components/mobile/price-as-of-banner";
import { profitToneClass } from "@mobile/components/mobile/profit-tone";
import { useInvestmentStore } from "@mobile/features/investments/stores/investment-store";
import { summarizeAccounts } from "@mobile/features/investments/utils/summarize-accounts";
import { useLiveAccounts } from "@mobile/features/investments/utils/use-live-accounts";
import { PortfolioPlantAvatar } from "@mobile/features/portfolio/components/portfolio-plant-avatar";
import { usePortfolioStore } from "@mobile/features/portfolio/stores/portfolio-store";
import { resolvePortfolioAccounts } from "@mobile/features/portfolio/utils/resolve-portfolio-accounts";
import { usePortfolioPlantViews } from "@mobile/features/portfolio/utils/use-portfolio-plants";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import { Badge } from "@mobile/seed-design/ui/badge";
import { List, ListButtonItem, ListDivider } from "@mobile/seed-design/ui/list";
import { ResultSection } from "@mobile/seed-design/ui/result-section";
import { formatReturnRate, numberToKorean } from "@mobile/utils/number-format";
import { formatProfitKorean } from "@mobile/utils/profit-color";
import { Divider, Icon } from "@seed-design/react";
import { useFlow } from "@stackflow/react";

export function PortfolioListMobile() {
  const portfolios = usePortfolioStore((s) => s.portfolios);
  const addPortfolio = usePortfolioStore((s) => s.addPortfolio);
  const storedInvestments = useInvestmentStore((s) => s.investments);
  // 저장된 평가금액이 아니라 지금 시세로 다시 계산한 금액을 보여준다 (계좌 상세와 같은 값).
  const investments = useLiveAccounts(storedInvestments);
  const { push } = useFlow();
  // 정원과 같은 식물 (단계·리밸런싱 필요) — 색 대신 이 식물로 포트폴리오를 구분한다.
  const { plants } = usePortfolioPlantViews();
  const plantById = useMemo(() => new Map(plants.map((p) => [p.portfolioId, p])), [plants]);
  // 목록의 금액은 포트폴리오에 연결된 계좌로 계산하므로, 가격 기준도 그 계좌들로 알린다.
  const linkedAccounts = useMemo(() => {
    const linkedIds = new Set(portfolios.flatMap((p) => p.accountIds));
    return investments.filter((inv) => linkedIds.has(inv.id));
  }, [portfolios, investments]);

  const handleAdd = () => {
    const id = addPortfolio();
    push("PortfolioDetail", { id });
  };

  if (portfolios.length === 0) {
    return (
      <div
        // seed-ignore: 빈 화면을 세로 가운데 두는 높이 — SEED 에 화면 높이 토큰이 없고, 감싼 화면이 높이를 주지 않아 ResultSection 의 grow 만으로는 채워지지 않는다
        className="flex min-h-[60dvh] flex-col"
      >
        <ResultSection
          title="포트폴리오가 없어요"
          description="목표 비중을 정의하면 리밸런싱 탭에서 실제 보유와 비교할 수 있어요."
          primaryActionProps={{ children: "첫 포트폴리오 만들기", onClick: handleAdd }}
        />
      </div>
    );
  }

  return (
    // 카드 대신 한 장의 표면 위에 행을 나열하고 디바이더로 구분한다.
    <div className="pb-x4">
      <HoldingsPriceAsOfBanner investments={linkedAccounts} />
      <p className="t3-regular text-fg-neutral-subtle flex h-x12 items-center px-x4">
        {portfolios.length}개 포트폴리오
      </p>
      <List>
        {portfolios.map((portfolio) => {
          const scopedAccounts = resolvePortfolioAccounts(portfolio, investments);
          // 삭제된 계좌는 연결 목록에 남아 있어도 세지 않는다.
          const linkEmpty = scopedAccounts.length === 0;
          // 연결 계좌의 평가금액·수익률 합 (홈·포트폴리오 상세와 같은 계산).
          const totals = summarizeAccounts(scopedAccounts);
          const plant = plantById.get(portfolio.id);

          return (
            <Fragment key={portfolio.id}>
              <ListDivider inset />
              <ListButtonItem
                // 이름이 길면 말줄임하도록 제목·설명을 행 너비로 늘린다 (SEED 목록 본문은 내용 너비로 줄어든다).
                className="[&>*]:self-stretch"
                alignItems="center"
                onClick={() => push("PortfolioDetail", { id: portfolio.id })}
                prefix={
                  <PortfolioPlantAvatar
                    portfolio={portfolio}
                    size={44}
                    needsRebalance={plant?.rebalancing === "needs-rebalancing"}
                  />
                }
                title={<span className="t5-bold block truncate">{portfolio.name}</span>}
                detail={
                  <span className="mt-x1_5 flex flex-wrap gap-x1">
                    <Badge tone="neutral" variant="weak">
                      {portfolio.allocations.length}종목
                    </Badge>
                    <Badge tone={linkEmpty ? "warning" : "neutral"} variant="weak">
                      {linkEmpty ? "연결 계좌 없음" : `계좌 ${scopedAccounts.length}개`}
                    </Badge>
                  </span>
                }
                suffix={
                  <span className="flex items-center gap-x3">
                    {!linkEmpty && (
                      <span className="shrink-0 text-right">
                        <span className="t5-bold text-fg-neutral block tabular-nums">
                          {numberToKorean(totals.current) || "0원"}
                        </span>
                        <span
                          className={`t3-medium block tabular-nums ${profitToneClass(totals.profit)}`}
                        >
                          {formatProfitKorean(totals.profit)} ({formatReturnRate(totals.returnRate)}
                          )
                        </span>
                      </span>
                    )}
                    <Icon svg={<IconChevronRightLine />} size="x5" color="fg.neutralSubtle" />
                  </span>
                }
              />
            </Fragment>
          );
        })}
      </List>

      <Divider />
      <div className="flex justify-center pt-x4">
        <ActionButton variant="ghost" size="medium" onClick={handleAdd}>
          <Icon svg={<IconPlusLine />} />
          포트폴리오 추가
        </ActionButton>
      </div>
    </div>
  );
}
