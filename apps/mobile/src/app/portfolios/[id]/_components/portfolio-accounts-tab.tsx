"use client";

import { Fragment, useMemo, useState } from "react";
import { IconChevronRightLine, IconPencilLine } from "@karrotmarket/react-monochrome-icon";
import { EmptyLine } from "@mobile/components/mobile/detail-layout";
import { useInvestmentStore } from "@mobile/features/investments/stores/investment-store";
import type { InvestmentItem, ValuedAccount } from "@mobile/features/investments/types/types";
import { accountKindLabel } from "@mobile/features/investments/utils/account-kind";
import { usePortfolioStore } from "@mobile/features/portfolio/stores/portfolio-store";
import type { PortfolioItem } from "@mobile/features/portfolio/types/types";
import type { LinkedPortfolioStatus } from "@mobile/features/portfolio/utils/linked-portfolio-status";
import {
  accountPortfolioMap,
  otherLinkedPortfolio,
  sortLinkedElsewhereLast,
} from "@mobile/features/portfolio/utils/portfolio-links";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { cn } from "@mobile/lib/utils";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import { Badge } from "@mobile/seed-design/ui/badge";
import {
  BottomSheetBody,
  BottomSheetContent,
  BottomSheetRoot,
} from "@mobile/seed-design/ui/bottom-sheet";
import { Checkmark } from "@mobile/seed-design/ui/checkbox";
import { List, ListButtonItem, ListCheckItem, ListDivider } from "@mobile/seed-design/ui/list";
import { numberToKorean } from "@mobile/utils/number-format";
import { Icon } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";
import { useFlow } from "@stackflow/react";
import { type AccountMove, MoveAccountSheet } from "./move-account-sheet";

/**
 * 포트폴리오 상세 "계좌" 탭: 연결된 계좌와 계좌마다 기준 안/기준 벗어남 (누르면 계좌 상세), 그 아래
 * "계좌 연결·해제" 로 연결할 계좌를 고르는 시트. 판정은 계좌 단위 (보유 + 예수금, 목표 비중 대비).
 */
export function PortfolioAccountsTab({
  portfolio,
  linkedAccounts,
  accountStatuses,
}: {
  portfolio: PortfolioItem;
  linkedAccounts: ValuedAccount[];
  accountStatuses: Map<string, LinkedPortfolioStatus | null>;
}) {
  useCopyVersion();
  const { push } = useFlow();
  const investments = useInvestmentStore((s) => s.investments);
  const [linking, setLinking] = useState(false);
  const [pendingMove, setPendingMove] = useState<AccountMove | null>(null);
  const toggleAccountLink = usePortfolioStore((s) => s.toggleAccountLink);

  if (investments.length === 0) {
    return <EmptyLine>{m.portfolios_detail_accounts_need_account()}</EmptyLine>;
  }

  return (
    <div>
      {linkedAccounts.length === 0 ? (
        <EmptyLine>{m.portfolios_detail_accounts_empty()}</EmptyLine>
      ) : (
        <List>
          {linkedAccounts.map((inv, index) => (
            <Fragment key={inv.id}>
              {index > 0 && <ListDivider />}
              <ListButtonItem
                alignItems="center"
                prefix={
                  // seed-ignore: 사용자가 고른 계좌 색 데이터
                  <span
                    className="size-x3 block rounded-full"
                    style={{ backgroundColor: inv.color }}
                    aria-hidden
                  />
                }
                title={
                  <span className="t5-bold">
                    {inv.accountName || m.portfolios_detail_accounts_unnamed()}
                  </span>
                }
                detail={
                  <span className="tabular-nums">
                    {m.portfolios_detail_accounts_value_line({
                      type: accountKindLabel(inv.country, inv.accountKind),
                      value: numberToKorean(inv.value) || m.common_zero_won(),
                    })}
                  </span>
                }
                suffix={
                  <span className="flex items-center gap-x2">
                    <RebalancingBadge status={accountStatuses.get(inv.id) ?? null} />
                    <Icon svg={<IconChevronRightLine />} size="x4" color="fg.neutralSubtle" />
                  </span>
                }
                onClick={() => push("AccountDetail", { id: inv.id })}
              />
            </Fragment>
          ))}
        </List>
      )}
      <div className="flex justify-center pt-x2">
        <ActionButton variant="ghost" size="medium" onClick={() => setLinking(true)}>
          <Icon svg={<IconPencilLine />} />
          {m.portfolios_detail_accounts_link_action()}
        </ActionButton>
      </div>

      <LinkAccountsSheet
        open={linking}
        onOpenChange={setLinking}
        portfolio={portfolio}
        investments={investments}
        onToggle={(accountId) => toggleAccountLink(portfolio.id, accountId)}
        onMove={(move) => {
          // 시트 위에 시트를 겹치지 않는다 — 연결 시트를 닫고 이동을 확인한다.
          setLinking(false);
          setPendingMove(move);
        }}
      />
      <MoveAccountSheet
        move={pendingMove}
        toPortfolioName={portfolio.name}
        onConfirm={(accountId) => toggleAccountLink(portfolio.id, accountId)}
        onClose={() => setPendingMove(null)}
      />
    </div>
  );
}

/**
 * 이 포트폴리오에 연결할 계좌를 체크하는 시트. 한 계좌는 하나의 포트폴리오에만 연결된다 — 다른
 * 포트폴리오에 연결된 계좌는 흐리게 끝에 두고, 체크하면 `onMove` 로 이동을 확인한다.
 */
function LinkAccountsSheet({
  open,
  onOpenChange,
  portfolio,
  investments,
  onToggle,
  onMove,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  portfolio: PortfolioItem;
  investments: InvestmentItem[];
  onToggle: (accountId: string) => void;
  onMove: (move: AccountMove) => void;
}) {
  useCopyVersion();
  const portfolios = usePortfolioStore((s) => s.portfolios);
  const portfolioByAccount = useMemo(() => accountPortfolioMap(portfolios), [portfolios]);
  const accounts = useMemo(
    () => sortLinkedElsewhereLast(investments, portfolioByAccount, portfolio.id),
    [investments, portfolioByAccount, portfolio.id]
  );
  const linkedIds = useMemo(() => new Set(portfolio.accountIds), [portfolio.accountIds]);

  return (
    <BottomSheetRoot open={open} onOpenChange={onOpenChange}>
      <BottomSheetContent title={m.portfolios_detail_accounts_link_title()} showHandle>
        <BottomSheetBody>
          <p className="t4-regular text-fg-neutral-subtle pb-x2">
            {m.portfolios_detail_accounts_link_description()}
          </p>
          <List as="fieldset">
            {accounts.map((inv) => {
              const other = otherLinkedPortfolio(portfolioByAccount, inv.id, portfolio.id);
              return (
                <ListCheckItem
                  key={inv.id}
                  title={inv.accountName || m.portfolios_detail_accounts_unnamed()}
                  detail={
                    other
                      ? m.portfolios_detail_accounts_linked_elsewhere({
                          portfolio: other.name || m.portfolios_detail_accounts_other_portfolio(),
                        })
                      : undefined
                  }
                  // 다른 포트폴리오에 연결된 계좌는 흐리게 — 체크하면 이동 확인 시트가 뜬다.
                  className={cn(other && "opacity-50")}
                  prefix={
                    <span
                      className="size-x3 block rounded-full"
                      style={{ backgroundColor: inv.color }}
                      aria-hidden
                    />
                  }
                  suffix={
                    <div className="flex items-center gap-x2">
                      <Badge variant="weak">{accountKindLabel(inv.country, inv.accountKind)}</Badge>
                      <Checkmark tone="neutral" size="large" />
                    </div>
                  }
                  checked={linkedIds.has(inv.id)}
                  onCheckedChange={() => {
                    if (other) {
                      onMove({
                        accountId: inv.id,
                        accountName: inv.accountName || m.portfolios_detail_accounts_unnamed(),
                        fromPortfolioName:
                          other.name || m.portfolios_detail_accounts_other_portfolio(),
                      });
                      return;
                    }
                    onToggle(inv.id);
                  }}
                />
              );
            })}
          </List>
        </BottomSheetBody>
      </BottomSheetContent>
    </BottomSheetRoot>
  );
}

/** 계좌의 기준 안/기준 벗어남. 판정은 계좌 단위 (보유 + 예수금, 목표 비중 대비). */
function RebalancingBadge({ status }: { status: LinkedPortfolioStatus | null }) {
  useCopyVersion();
  if (status?.state === "needs-rebalancing") {
    return (
      <Badge tone="warning" variant="solid" className="shrink-0">
        {m.rebalancing_status_outside()}
      </Badge>
    );
  }
  if (status?.state === "ok") {
    return (
      <Badge tone="positive" variant="weak" className="shrink-0">
        {m.rebalancing_status_within()}
      </Badge>
    );
  }
  return (
    <Badge tone="neutral" variant="weak" className="shrink-0">
      {m.rebalancing_status_unknown()}
    </Badge>
  );
}
