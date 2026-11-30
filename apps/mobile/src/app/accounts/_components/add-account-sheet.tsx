"use client";

import { useState } from "react";
import { IconPlusCircleLine } from "@karrotmarket/react-monochrome-icon";
import { useInvestmentStore } from "@mobile/features/investments/stores/investment-store";
import {
  NEW_ACCOUNT_COUNTRY,
  NEW_ACCOUNT_KINDS,
} from "@mobile/features/investments/types/constants";
import { accountKindLabel } from "@mobile/features/investments/utils/account-kind";
import { type HoldingSeed, toHoldingSeeds } from "@mobile/features/investments/utils/holding-seeds";
import { PortfolioPlantAvatar } from "@mobile/features/portfolio/components/portfolio-plant-avatar";
import { usePortfolioStore } from "@mobile/features/portfolio/stores/portfolio-store";
import { useCopyVersion } from "@mobile/lib/live-copy";
import {
  BottomSheetBody,
  BottomSheetContent,
  BottomSheetRoot,
} from "@mobile/seed-design/ui/bottom-sheet";
import { List, ListButtonItem } from "@mobile/seed-design/ui/list";
import { Icon } from "@seed-design/react";
import type { AccountKind } from "@seedbook/domain";
import { m } from "@seedbook/domain/copy";
import { useFlow } from "@stackflow/react";

interface AddAccountSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function SourceHeader({ children }: { children: string }) {
  return <p className="t3-bold text-fg-neutral-subtle px-x4 pt-x4 pb-x1">{children}</p>;
}

/**
 * 계좌 추가: 유형 선택 → 시작 종목 선택 (빈 계좌 / 기존 계좌 종목 복사 / 포트폴리오 종목).
 * 종목은 수량 0 으로 들어가고, 생성 뒤 계좌 상세로 이동해 수량을 입력한다.
 * 포트폴리오에서 시작하면 새 계좌를 그 포트폴리오에 자동 연결한다.
 */
export function AddAccountSheet({ open, onOpenChange }: AddAccountSheetProps) {
  useCopyVersion();
  const { push } = useFlow();
  const investments = useInvestmentStore((s) => s.investments);
  const addInvestmentWithType = useInvestmentStore((s) => s.addInvestmentWithType);
  const portfolios = usePortfolioStore((s) => s.portfolios);
  const toggleAccountLink = usePortfolioStore((s) => s.toggleAccountLink);

  const [accountKind, setAccountKind] = useState<AccountKind | null>(null);

  const accountSources = investments
    .map((inv) => ({ inv, seeds: toHoldingSeeds(inv.holdings ?? []) }))
    .filter((s) => s.seeds.length > 0);
  const portfolioSources = portfolios
    .map((p) => ({ portfolio: p, seeds: toHoldingSeeds(p.allocations) }))
    .filter((s) => s.seeds.length > 0);
  const hasSources = accountSources.length > 0 || portfolioSources.length > 0;

  const handleOpenChange = (next: boolean) => {
    if (!next) setAccountKind(null);
    onOpenChange(next);
  };

  const create = (kind: AccountKind, holdings: HoldingSeed[] = [], linkPortfolioId?: string) => {
    const id = addInvestmentWithType(kind, { holdings });
    if (linkPortfolioId) toggleAccountLink(linkPortfolioId, id);
    handleOpenChange(false);
    push("AccountDetail", { id });
  };

  return (
    <BottomSheetRoot open={open} onOpenChange={handleOpenChange}>
      {accountKind === null ? (
        <BottomSheetContent
          title={m.accounts_add_title()}
          description={m.accounts_add_kind_description()}
          showHandle
        >
          <BottomSheetBody>
            <List>
              {NEW_ACCOUNT_KINDS.map((kind) => (
                <ListButtonItem
                  key={kind}
                  title={accountKindLabel(NEW_ACCOUNT_COUNTRY, kind)}
                  onClick={() => (hasSources ? setAccountKind(kind) : create(kind))}
                />
              ))}
            </List>
          </BottomSheetBody>
        </BottomSheetContent>
      ) : (
        <BottomSheetContent
          title={m.accounts_add_source_title()}
          description={m.accounts_add_source_description({
            kind: accountKindLabel(NEW_ACCOUNT_COUNTRY, accountKind),
          })}
          showHandle
        >
          <BottomSheetBody>
            <List>
              <ListButtonItem
                prefix={<Icon svg={<IconPlusCircleLine />} />}
                title={m.accounts_add_empty_title()}
                detail={m.accounts_add_empty_detail()}
                onClick={() => create(accountKind)}
              />
            </List>

            {portfolioSources.length > 0 && (
              <>
                <SourceHeader>{m.accounts_add_from_portfolio()}</SourceHeader>
                <List>
                  {portfolioSources.map(({ portfolio, seeds }) => (
                    <ListButtonItem
                      key={portfolio.id}
                      prefix={<PortfolioPlantAvatar portfolio={portfolio} size={28} />}
                      title={portfolio.name}
                      detail={m.accounts_add_from_portfolio_detail({ count: seeds.length })}
                      onClick={() => create(accountKind, seeds, portfolio.id)}
                    />
                  ))}
                </List>
              </>
            )}

            {accountSources.length > 0 && (
              <>
                <SourceHeader>{m.accounts_add_from_account()}</SourceHeader>
                <List>
                  {accountSources.map(({ inv, seeds }) => (
                    <ListButtonItem
                      key={inv.id}
                      prefix={
                        <span
                          className="size-x3 block rounded-full"
                          style={{ backgroundColor: inv.color }}
                          aria-hidden
                        />
                      }
                      title={inv.accountName}
                      detail={m.accounts_add_from_account_detail({
                        count: seeds.length,
                        kind: accountKindLabel(inv.country, inv.accountKind),
                      })}
                      onClick={() => create(accountKind, seeds)}
                    />
                  ))}
                </List>
              </>
            )}
          </BottomSheetBody>
        </BottomSheetContent>
      )}
    </BottomSheetRoot>
  );
}
