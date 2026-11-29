"use client";

import { useState } from "react";
import { EmptyLine, TabToolbar } from "@mobile/components/mobile/detail-layout";
import { useAccountValueRecords } from "@mobile/features/investments/utils/account-value-records";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import { List, ListItem } from "@mobile/seed-design/ui/list";
import { numberToKorean } from "@mobile/utils/number-format";
import { m } from "@seedbook/domain/copy";

const RECORDS_PREVIEW = 10;

/** `YYYY-MM-DD` (KST 날짜) → 화면 날짜. 날짜 문자열을 그대로 읽는다 (시간대 변환 없이). */
function formatDay(date: string): string {
  const [y, mo, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y ?? 1970, (mo ?? 1) - 1, d ?? 1)).toLocaleDateString("ko-KR", {
    timeZone: "UTC",
  });
}

/**
 * 계좌 상세 "기록" 탭 — 계좌의 하루 평가 기록 (최근부터). 평일 장 마감 뒤 그날 종가로 한 번 남는다 (cloud 는 서버,
 * local 은 기기, `useAccountValueRecords`). 손으로 더하거나 지우지 않는다.
 */
export function AccountValueRecords({ accountId }: { accountId: string }) {
  useCopyVersion();
  const state = useAccountValueRecords(accountId);
  const [showAll, setShowAll] = useState(false);
  const records = state.status === "ready" ? state.records : [];
  const visible = showAll ? records : records.slice(0, RECORDS_PREVIEW);

  return (
    <>
      <TabToolbar
        meta={records.length > 0 ? m.accounts_records_count({ count: records.length }) : undefined}
      />
      <p className="t3-regular text-fg-neutral-subtle px-x4 pb-x2">{m.accounts_records_note()}</p>
      {state.status === "error" ? (
        <EmptyLine>{m.accounts_records_load_failed()}</EmptyLine>
      ) : state.status === "ready" && records.length === 0 ? (
        <EmptyLine>{m.accounts_records_empty()}</EmptyLine>
      ) : (
        <List>
          {visible.map((r) => (
            <ListItem
              key={r.date}
              title={formatDay(r.date)}
              suffix={
                <span className="t4-medium tabular-nums">
                  {numberToKorean(r.totalValue) || m.common_zero_won()}
                </span>
              }
            />
          ))}
        </List>
      )}
      {records.length > RECORDS_PREVIEW && (
        <div className="px-x4 pt-x1">
          <ActionButton
            variant="neutralWeak"
            size="small"
            className="w-full"
            onClick={() => setShowAll((v) => !v)}
          >
            {showAll
              ? m.accounts_records_fold()
              : m.accounts_records_more({ count: records.length - RECORDS_PREVIEW })}
          </ActionButton>
        </div>
      )}
    </>
  );
}
