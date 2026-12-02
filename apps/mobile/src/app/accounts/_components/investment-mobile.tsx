import { useMemo, useState } from "react";
import { IconChevronDownSmallLine, IconPlusLine } from "@karrotmarket/react-monochrome-icon";
import { HoldingsPriceAsOfBanner } from "@mobile/components/mobile/price-as-of-banner";
import { useInvestmentStore } from "@mobile/features/investments/stores/investment-store";
import { sortAccounts } from "@mobile/features/investments/utils/sort-accounts";
import { useLiveAccounts } from "@mobile/features/investments/utils/use-live-accounts";
import { useLinkedPortfolioStatus } from "@mobile/features/portfolio/utils/use-linked-portfolio-status";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { savePreferences } from "@mobile/lib/preferences";
import { usePreferencesStore } from "@mobile/lib/preferences-store";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import {
  ChipTabsContent,
  ChipTabsList,
  ChipTabsRoot,
  ChipTabsTrigger,
} from "@mobile/seed-design/ui/chip-tabs";
import { ResultSection } from "@mobile/seed-design/ui/result-section";
import { Divider, Icon } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";
import type { AccountSortOption } from "@seedbook/domain/sort-options";
import { AccountSummaryCard } from "./account-summary-card";
import { AddAccountSheet } from "./add-account-sheet";
import { accountSortOptions, SortSheet, sortOptionLabel } from "./investment-sheets";
import { HoldingsSummaryList, MonthlySummaryList } from "./investment-stats";

type Tab = "accounts" | "holdings" | "monthly";

/**
 * 모바일 "계좌" 탭: 계좌 목록과 통계(종목 / 월별 내역)를 칩 탭으로 나눠 보여준다 (기본은
 * 계좌). 계좌를 탭하면 계좌 상세(`/accounts/[id]`)로 이동한다. 총 평가금액은 홈(정원)에 있다.
 * 계좌 순서 변경(drag)과 여러 사용자 합산(aggregate) 보기는 데스크탑에서만 지원한다.
 */
export function InvestmentMobile() {
  useCopyVersion();
  const storedInvestments = useInvestmentStore((s) => s.investments);
  // 저장된 평가금액이 아니라 지금 시세로 다시 계산한 금액을 보여준다 (계좌 상세와 같은 값).
  const investments = useLiveAccounts(storedInvestments);
  const statusFor = useLinkedPortfolioStatus();

  const [tab, setTab] = useState<Tab>("accounts");
  const [addOpen, setAddOpen] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);
  // 정렬은 계정 설정 — 새로고침·다른 기기에서도 이어진다.
  const accountSort = usePreferencesStore((s) => s.accountSortOption);
  const setAccountSort = (option: AccountSortOption) =>
    void savePreferences({ accountSortOption: option });

  const sortedAccounts = useMemo(
    () => sortAccounts(investments, accountSort),
    [investments, accountSort]
  );

  const statusByAccount = useMemo(
    () => new Map(investments.map((inv) => [inv.id, statusFor(inv.id)])),
    [investments, statusFor]
  );

  const addSheet = <AddAccountSheet open={addOpen} onOpenChange={setAddOpen} />;

  if (investments.length === 0) {
    return (
      <div
        // seed-ignore: 빈 화면을 세로 가운데 두는 높이 — SEED 에 화면 높이 토큰이 없고, 감싼 화면이 높이를 주지 않아 ResultSection 의 grow 만으로는 채워지지 않는다
        className="flex min-h-[60dvh] flex-col"
      >
        <ResultSection
          title={m.accounts_list_empty_title()}
          description={m.accounts_list_empty_description()}
          primaryActionProps={{
            children: m.accounts_list_add(),
            onClick: () => setAddOpen(true),
          }}
        />
        {addSheet}
      </div>
    );
  }

  return (
    <div className="pb-x4">
      <HoldingsPriceAsOfBanner investments={investments} />
      <div className="pt-x3" />
      <ChipTabsRoot
        value={tab}
        onValueChange={(value) => setTab(value as Tab)}
        variant="neutralSolid"
        size="medium"
      >
        <ChipTabsList>
          <ChipTabsTrigger value="accounts">{m.accounts_list_tab_accounts()}</ChipTabsTrigger>
          <ChipTabsTrigger value="holdings">{m.accounts_list_tab_holdings()}</ChipTabsTrigger>
          <ChipTabsTrigger value="monthly">{m.accounts_list_tab_monthly()}</ChipTabsTrigger>
        </ChipTabsList>
        <ChipTabsContent value="monthly">
          <div className="pt-x2">
            <MonthlySummaryList investments={storedInvestments} />
          </div>
        </ChipTabsContent>
        <ChipTabsContent value="holdings">
          <HoldingsSummaryList investments={storedInvestments} />
        </ChipTabsContent>
        <ChipTabsContent value="accounts">
          <div className="flex h-x12 items-center px-x4">
            <span className="t3-regular text-fg-neutral-subtle flex-1">
              {m.accounts_list_count({ count: investments.length })}
            </span>
            <ActionButton
              variant="ghost"
              size="small"
              // 버튼 안쪽 여백만큼 바깥으로 밀어 오른쪽 끝을 다른 항목과 맞춘다.
              bleedX="asPadding"
              onClick={() => setSortOpen(true)}
            >
              {sortOptionLabel(accountSortOptions(), accountSort)}
              <Icon svg={<IconChevronDownSmallLine />} />
            </ActionButton>
          </div>
          {sortedAccounts.map((item) => (
            <div key={item.id}>
              <Divider inset />
              <AccountSummaryCard
                item={item}
                linkedPortfolio={statusByAccount.get(item.id) ?? null}
              />
            </div>
          ))}

          <Divider />
          <div className="flex justify-center pt-x4">
            <ActionButton variant="ghost" size="medium" onClick={() => setAddOpen(true)}>
              <Icon svg={<IconPlusLine />} />
              {m.accounts_list_add()}
            </ActionButton>
          </div>
        </ChipTabsContent>
      </ChipTabsRoot>

      {addSheet}
      <SortSheet
        open={sortOpen}
        onOpenChange={setSortOpen}
        title={m.accounts_list_sort_title()}
        options={accountSortOptions()}
        value={accountSort}
        onChange={setAccountSort}
      />
    </div>
  );
}
