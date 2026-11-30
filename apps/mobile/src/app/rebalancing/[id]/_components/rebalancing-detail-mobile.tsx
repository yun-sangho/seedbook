"use client";

import { switchTab } from "@mobile/app/_stack/stack-control";
import { useInvestmentStore } from "@mobile/features/investments/stores/investment-store";
import { usePortfolioStore } from "@mobile/features/portfolio/stores/portfolio-store";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { ResultSection } from "@mobile/seed-design/ui/result-section";
import { m } from "@seedbook/domain/copy";
import { useFlow } from "@stackflow/react";
import { AccountRebalancingMobile, type RebalancingStep } from "./account-rebalancing-mobile";

/**
 * 계좌 리밸런싱 상세. 계좌에 연결된 포트폴리오의 목표 비중으로 이 계좌를 맞춘다.
 */
export function RebalancingDetailMobile({
  id,
  step = "status",
}: {
  id: string;
  step?: RebalancingStep;
}) {
  useCopyVersion();
  const account = useInvestmentStore((s) => s.investments.find((inv) => inv.id === id));
  // 한 계좌는 하나의 포트폴리오에만 연결된다 (`portfolio-links.ts`).
  const portfolio = usePortfolioStore((s) => s.portfolios.find((p) => p.accountIds.includes(id)));
  const { push, pop } = useFlow();

  if (!account) {
    return (
      <div
        // seed-ignore: 빈 화면을 세로 가운데 두는 높이 — SEED 에 화면 높이 토큰이 없고, 감싼 화면이 높이를 주지 않아 ResultSection 의 grow 만으로는 채워지지 않는다
        className="flex min-h-[60dvh] flex-col"
      >
        <ResultSection
          title="계좌를 찾을 수 없어요"
          description="삭제되었거나 잘못된 링크일 수 있습니다."
          primaryActionProps={{
            children: "리밸런싱 목록으로",
            onClick: () => pop(),
          }}
        />
      </div>
    );
  }

  if (!portfolio) {
    return (
      <div
        // seed-ignore: 빈 화면을 세로 가운데 두는 높이 — SEED 에 화면 높이 토큰이 없고, 감싼 화면이 높이를 주지 않아 ResultSection 의 grow 만으로는 채워지지 않는다
        className="flex min-h-[60dvh] flex-col"
      >
        <ResultSection
          title="연결된 포트폴리오가 없어요"
          description={m.rebalancing_no_portfolio_description()}
          primaryActionProps={{
            children: "포트폴리오로 이동",
            // 포트폴리오 목록은 홈 정원이다 — 포트폴리오를 골라 계좌 탭에서 이 계좌를 연결한다.
            onClick: () => switchTab("home"),
          }}
        />
      </div>
    );
  }

  return (
    <div className="pb-x4">
      {portfolio.allocations.length === 0 ? (
        <div
          // seed-ignore: 빈 화면을 세로 가운데 두는 높이 — SEED 에 화면 높이 토큰이 없고, 감싼 화면이 높이를 주지 않아 ResultSection 의 grow 만으로는 채워지지 않는다
          className="flex min-h-[50dvh] flex-col"
        >
          <ResultSection
            title="목표 비중이 없어요"
            description={`"${portfolio.name}" 포트폴리오에서 목표 종목과 비중을 먼저 설정해주세요.`}
            primaryActionProps={{
              children: "포트폴리오 설정으로",
              onClick: () => push("PortfolioDetail", { id: portfolio.id }),
            }}
          />
        </div>
      ) : (
        // 연결 포트폴리오가 바뀌면 현금 시뮬레이션 입력을 초기화한다.
        <AccountRebalancingMobile
          key={portfolio.id}
          portfolio={portfolio}
          account={account}
          step={step}
        />
      )}
    </div>
  );
}
