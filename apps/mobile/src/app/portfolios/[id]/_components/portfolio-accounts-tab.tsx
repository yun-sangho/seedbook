"use client";

import { Fragment, useMemo, useState } from "react";
import { IconChevronRightLine, IconPencilLine } from "@karrotmarket/react-monochrome-icon";
import { EmptyLine } from "@mobile/components/mobile/detail-layout";
import { useInvestmentStore } from "@mobile/features/investments/stores/investment-store";
import type { InvestmentItem } from "@mobile/features/investments/types/types";
import { usePortfolioStore } from "@mobile/features/portfolio/stores/portfolio-store";
import type { PortfolioItem } from "@mobile/features/portfolio/types/types";
import type { LinkedPortfolioStatus } from "@mobile/features/portfolio/utils/linked-portfolio-status";
import {
  accountPortfolioMap,
  otherLinkedPortfolio,
  sortLinkedElsewhereLast,
} from "@mobile/features/portfolio/utils/portfolio-links";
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
  linkedAccounts: InvestmentItem[];
  accountStatuses: Map<string, LinkedPortfolioStatus | null>;
}) {
  const { push } = useFlow();
  const investments = useInvestmentStore((s) => s.investments);
  const [linking, setLinking] = useState(false);
  const [pendingMove, setPendingMove] = useState<AccountMove | null>(null);
  const toggleAccountLink = usePortfolioStore((s) => s.toggleAccountLink);

  if (investments.length === 0) {
    return <EmptyLine>투자 계좌를 먼저 추가한 뒤 연결할 수 있습니다.</EmptyLine>;
  }

  return (
    <div className="pt-x2">
      {linkedAccounts.length === 0 ? (
        <EmptyLine>연결된 계좌가 없어요. 연결한 계좌를 이 비중으로 리밸런싱해요.</EmptyLine>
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
                title={<span className="t5-bold">{inv.accountName || "이름 없는 계좌"}</span>}
                detail={
                  <span className="tabular-nums">
                    {inv.accountType} · {numberToKorean(inv.currentValue) || "0원"}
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
          계좌 연결·해제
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
  const portfolios = usePortfolioStore((s) => s.portfolios);
  const portfolioByAccount = useMemo(() => accountPortfolioMap(portfolios), [portfolios]);
  const accounts = useMemo(
    () => sortLinkedElsewhereLast(investments, portfolioByAccount, portfolio.id),
    [investments, portfolioByAccount, portfolio.id]
  );
  const linkedIds = useMemo(() => new Set(portfolio.accountIds), [portfolio.accountIds]);

  return (
    <BottomSheetRoot open={open} onOpenChange={onOpenChange}>
      <BottomSheetContent title="계좌 연결" showHandle>
        <BottomSheetBody>
          <p className="t4-regular text-fg-neutral-subtle pb-x2">
            체크한 계좌를 이 포트폴리오의 비중으로 리밸런싱해요.
          </p>
          <List as="fieldset">
            {accounts.map((inv) => {
              const other = otherLinkedPortfolio(portfolioByAccount, inv.id, portfolio.id);
              return (
                <ListCheckItem
                  key={inv.id}
                  title={inv.accountName || "이름 없는 계좌"}
                  detail={other ? `${other.name || "다른 포트폴리오"}에 연결됨` : undefined}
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
                      {inv.accountType && <Badge variant="weak">{inv.accountType}</Badge>}
                      <Checkmark tone="neutral" size="large" />
                    </div>
                  }
                  checked={linkedIds.has(inv.id)}
                  onCheckedChange={() => {
                    if (other) {
                      onMove({
                        accountId: inv.id,
                        accountName: inv.accountName || "이름 없는 계좌",
                        fromPortfolioName: other.name || "다른 포트폴리오",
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
  if (status?.state === "needs-rebalancing") {
    return (
      <Badge tone="warning" variant="solid" className="shrink-0">
        기준 벗어남
      </Badge>
    );
  }
  if (status?.state === "ok") {
    return (
      <Badge tone="positive" variant="weak" className="shrink-0">
        기준 안
      </Badge>
    );
  }
  return (
    <Badge tone="neutral" variant="weak" className="shrink-0">
      판단 불가
    </Badge>
  );
}
