"use client";

import { Fragment, useMemo } from "react";
import { IconChevronRightLine } from "@karrotmarket/react-monochrome-icon";
import { switchTab } from "@mobile/app/_stack/stack-control";
import { useInvestmentStore } from "@mobile/features/investments/stores/investment-store";
import { accountKindLabel } from "@mobile/features/investments/utils/account-kind";
import { useLiveAccounts } from "@mobile/features/investments/utils/use-live-accounts";
import {
  type AccountRebalancingState,
  groupAccountsByRebalancingState,
} from "@mobile/features/portfolio/utils/group-accounts-by-rebalancing-state";
import type { LinkedPortfolioStatus } from "@mobile/features/portfolio/utils/linked-portfolio-status";
import { useLinkedPortfolioStatus } from "@mobile/features/portfolio/utils/use-linked-portfolio-status";
import { useRebalancingStore } from "@mobile/features/rebalancing/stores/rebalancing-store";
import {
  findInProgressForAccount,
  rebalancingProgress,
} from "@mobile/features/rebalancing/utils/rebalancing-session";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { Badge } from "@mobile/seed-design/ui/badge";
import { List, ListButtonItem, ListDivider } from "@mobile/seed-design/ui/list";
import { ResultSection } from "@mobile/seed-design/ui/result-section";
import { numberToKorean } from "@mobile/utils/number-format";
import { Divider, Icon } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";
import { useFlow } from "@stackflow/react";

function groupTitle(state: AccountRebalancingState): string {
  switch (state) {
    case "needs-rebalancing":
      return m.rebalancing_list_group_outside();
    case "ok":
      return m.rebalancing_list_group_within();
    case "unknown":
      return m.rebalancing_list_group_unknown();
    case "unlinked":
      return m.rebalancing_list_group_unlinked();
  }
}

/**
 * 하단 탭 "리밸런싱": 리밸런싱 대상은 계좌다. 계좌를 상태별(기준 벗어남 → 기준 안 →
 * 판단 불가 → 연결 없음)로 묶어 보여주고, 탭하면 계좌 리밸런싱 상세로 들어간다.
 */
export function RebalancingListMobile() {
  // 계좌 종류 이름이 카탈로그 문구다 (`accountKindLabel`).
  useCopyVersion();
  const storedInvestments = useInvestmentStore((s) => s.investments);
  // 저장된 평가금액이 아니라 지금 시세로 다시 계산한 금액을 보여준다 (계좌 상세와 같은 값).
  const investments = useLiveAccounts(storedInvestments);
  const sessions = useRebalancingStore((s) => s.sessions);
  const statusFor = useLinkedPortfolioStatus();
  const { push } = useFlow();

  const groups = useMemo(
    () =>
      groupAccountsByRebalancingState(
        investments.map((account) => ({ account, status: statusFor(account.id) }))
      ),
    [investments, statusFor]
  );

  if (investments.length === 0) {
    return (
      <div
        // seed-ignore: 빈 화면을 세로 가운데 두는 높이 — SEED 에 화면 높이 토큰이 없고, 감싼 화면이 높이를 주지 않아 ResultSection 의 grow 만으로는 채워지지 않는다
        className="flex min-h-[60dvh] flex-col"
      >
        <ResultSection
          title={m.rebalancing_list_empty_title()}
          description={m.rebalancing_list_empty_description()}
          primaryActionProps={{
            children: m.rebalancing_list_empty_action(),
            onClick: () => switchTab("accounts"),
          }}
        />
      </div>
    );
  }

  return (
    <div className="pb-x4">
      {groups.map((group, groupIndex) => (
        <section key={group.state}>
          {groupIndex > 0 && <Divider />}
          <div className="flex items-baseline gap-x2 px-x4 pt-x5 pb-x2">
            <h2
              className={
                group.state === "needs-rebalancing" ? "t5-bold text-fg-warning" : "t5-bold"
              }
            >
              {groupTitle(group.state)}
            </h2>
            <span className="t3-regular text-fg-neutral-subtle tabular-nums">
              {group.rows.length}
            </span>
          </div>
          <List>
            {group.rows.map(({ account, status }, rowIndex) => {
              // 한 계좌에는 리밸런싱을 하나만 진행한다 — 진행 중이면 그 리밸런싱으로 간다.
              const inProgress = findInProgressForAccount(sessions, account.id);
              const progress = inProgress && rebalancingProgress(inProgress);
              const needsRebalancing = !inProgress && status?.state === "needs-rebalancing";
              return (
                <Fragment key={account.id}>
                  {rowIndex > 0 && <ListDivider inset />}
                  <ListButtonItem
                    // 이름이 길면 말줄임하도록 제목·설명을 행 너비로 늘린다 (SEED 목록 본문은 내용 너비로 줄어든다).
                    className="[&>*]:self-stretch"
                    onClick={() =>
                      inProgress
                        ? push("RebalancingSession", { id: inProgress.id })
                        : push("RebalancingDetail", { id: account.id })
                    }
                    prefix={
                      <>
                        {needsRebalancing && (
                          <span
                            className="bg-bg-warning-solid absolute inset-y-[var(--seed-dimension-x3)] left-0 w-x1 rounded-r-full"
                            aria-hidden
                          />
                        )}
                        <span
                          className="size-x3 block rounded-full"
                          style={{ backgroundColor: account.color }}
                          aria-hidden
                        />
                      </>
                    }
                    title={
                      <span className="t5-bold block truncate">
                        {account.accountName || m.rebalancing_list_unnamed_account()}
                      </span>
                    }
                    detail={
                      <span className="block">
                        <span className="t3-regular text-fg-neutral-subtle block tabular-nums">
                          {accountKindLabel(account.country, account.accountKind)} ·{" "}
                          {numberToKorean(account.value) || m.common_zero_won()}
                        </span>
                        <span className="mt-x2 flex flex-wrap gap-x1">
                          {progress ? (
                            <Badge tone="informative" variant="weak">
                              {m.rebalancing_list_in_progress({
                                done: progress.done,
                                total: progress.total,
                              })}
                            </Badge>
                          ) : status ? (
                            <PortfolioStatusBadge status={status} />
                          ) : (
                            <Badge tone="neutral" variant="weak">
                              {m.rebalancing_list_unlinked()}
                            </Badge>
                          )}
                        </span>
                      </span>
                    }
                    suffix={
                      <Icon svg={<IconChevronRightLine />} size="x5" color="fg.neutralSubtle" />
                    }
                  />
                </Fragment>
              );
            })}
          </List>
        </section>
      ))}
    </div>
  );
}

function PortfolioStatusBadge({ status }: { status: LinkedPortfolioStatus }) {
  if (status.state === "needs-rebalancing") {
    return (
      <Badge tone="warning" variant="weak">
        {m.rebalancing_list_status_outside({ name: status.name })}
      </Badge>
    );
  }
  if (status.state === "ok") {
    return (
      <Badge tone="positive" variant="weak">
        {m.rebalancing_list_status_within({ name: status.name })}
      </Badge>
    );
  }
  return (
    <Badge tone="neutral" variant="weak">
      {m.rebalancing_list_status_unknown({ name: status.name })}
    </Badge>
  );
}
