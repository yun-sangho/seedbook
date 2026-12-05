import { randomUUID } from "node:crypto";
import {
  listAccountValueRecords,
  queryAccountValueRecords,
  queryPortfolioValueRecords,
  queryTotalValueRecords,
  saveValueRecords,
} from "@seedbook/database";
import {
  type AccountValueRecord,
  type PortfolioValueRecord,
  parseValueRecordCursor,
  totalValueRecord,
  valueRecordCursor,
} from "@seedbook/domain/v1/value-record";
import { openTestDb } from "@test/db/test-db";
import { afterAll, describe, expect, it } from "vitest";

/** 기록 화면이 필요한 만큼만 받기 — 대상 하나, 월별(대상·달마다 마지막 줄), 쪽(최근부터). */

const { db, createTestUser, close } = openTestDb();
afterAll(close);

/** id 는 시각 순서와 같게 — 같은 시각이면 id 가 순서를 정한다. */
let seq = 0;
const nextId = () => `00000000-0000-4000-8000-${String(++seq).padStart(12, "0")}`;

function accountLine(accountId: string, occurredAt: string, totalValue = 1): AccountValueRecord {
  return {
    id: nextId(),
    accountId,
    occurredAt,
    totalValue,
    detail: { kind: "auto", accountName: "ISA", portfolioName: null },
  };
}

function portfolioLine(
  portfolioId: string,
  occurredAt: string,
  totalValue = 1
): PortfolioValueRecord {
  return {
    id: nextId(),
    portfolioId,
    occurredAt,
    totalValue,
    detail: { kind: "auto", portfolioName: "노후" },
  };
}

describe("queryAccountValueRecords — monthly", () => {
  it("keeps each account's last line of each KST month, in time order", async () => {
    const userId = await createTestUser();
    const a = randomUUID();
    const b = randomUUID();
    const lines = [
      accountLine(a, "2026-10-05T03:00:00.000Z", 10),
      accountLine(a, "2026-10-20T03:00:00.000Z", 20),
      // 10/31 23:30 KST — 아직 10월.
      accountLine(a, "2026-10-31T14:30:00.000Z", 30),
      // 11/1 00:30 KST — UTC 로는 10월이지만 11월이다.
      accountLine(a, "2026-10-31T15:30:00.000Z", 40),
      accountLine(b, "2026-10-10T03:00:00.000Z", 50),
    ];
    await saveValueRecords(db, userId, { accounts: lines });

    const { records } = await queryAccountValueRecords(db, userId, {
      subjectId: null,
      view: "monthly",
    });

    expect(records.map((r) => r.totalValue)).toEqual([50, 30, 40]);
  });

  it("keeps only the asked account", async () => {
    const userId = await createTestUser();
    const a = randomUUID();
    await saveValueRecords(db, userId, {
      accounts: [
        accountLine(a, "2026-10-05T03:00:00.000Z", 10),
        accountLine(randomUUID(), "2026-10-06T03:00:00.000Z", 20),
      ],
    });

    const { records } = await queryAccountValueRecords(db, userId, {
      subjectId: a,
      view: "monthly",
    });

    expect(records.map((r) => r.totalValue)).toEqual([10]);
  });

  it("does not read another user's lines", async () => {
    const mine = await createTestUser();
    const theirs = await createTestUser();
    const a = randomUUID();
    await saveValueRecords(db, theirs, { accounts: [accountLine(a, "2026-10-05T03:00:00.000Z")] });

    const { records } = await queryAccountValueRecords(db, mine, {
      subjectId: a,
      view: "monthly",
    });

    expect(records).toEqual([]);
  });
});

describe("queryAccountValueRecords — pages", () => {
  it("walks every line latest first without gaps or repeats, lines at the same time included", async () => {
    const userId = await createTestUser();
    const a = randomUUID();
    const sameTime = "2026-11-02T03:00:00.000Z";
    await saveValueRecords(db, userId, {
      accounts: [
        accountLine(a, "2026-11-01T03:00:00.000Z"),
        accountLine(a, sameTime),
        accountLine(a, sameTime),
        accountLine(a, sameTime),
        accountLine(a, "2026-11-03T03:00:00.000Z"),
        accountLine(randomUUID(), "2026-11-04T03:00:00.000Z"),
      ],
    });
    const all = (await listAccountValueRecords(db, userId))
      .filter((r) => r.accountId === a)
      .reverse();

    const seen: AccountValueRecord[] = [];
    const pages: boolean[] = [];
    let before = null;
    for (;;) {
      const page = await queryAccountValueRecords(db, userId, {
        subjectId: a,
        view: "page",
        before,
        limit: 2,
      });
      seen.push(...page.records);
      pages.push(page.hasMore);
      if (!page.hasMore) break;
      before = parseValueRecordCursor(valueRecordCursor(page.records.at(-1)!));
    }

    expect(seen.map((r) => r.id)).toEqual(all.map((r) => r.id));
    expect(pages).toEqual([true, true, false]);
  });

  it("reads every account without a subject", async () => {
    const userId = await createTestUser();
    await saveValueRecords(db, userId, {
      accounts: [
        accountLine(randomUUID(), "2026-11-01T03:00:00.000Z", 1),
        accountLine(randomUUID(), "2026-11-02T03:00:00.000Z", 2),
      ],
    });

    const page = await queryAccountValueRecords(db, userId, {
      subjectId: null,
      view: "page",
      before: null,
      limit: 10,
    });

    expect(page).toMatchObject({ hasMore: false });
    expect(page.records.map((r) => r.totalValue)).toEqual([2, 1]);
  });
});

describe("queryPortfolioValueRecords", () => {
  it("keeps the asked portfolio's last line of each month", async () => {
    const userId = await createTestUser();
    const p = randomUUID();
    await saveValueRecords(db, userId, {
      portfolios: [
        portfolioLine(p, "2026-10-05T03:00:00.000Z", 10),
        portfolioLine(p, "2026-10-06T03:00:00.000Z", 20),
        portfolioLine(p, "2026-11-06T03:00:00.000Z", 30),
        portfolioLine(randomUUID(), "2026-11-07T03:00:00.000Z", 40),
      ],
    });

    const { records } = await queryPortfolioValueRecords(db, userId, {
      subjectId: p,
      view: "monthly",
    });

    expect(records.map((r) => r.totalValue)).toEqual([20, 30]);
  });

  it("pages the asked portfolio latest first", async () => {
    const userId = await createTestUser();
    const p = randomUUID();
    await saveValueRecords(db, userId, {
      portfolios: [
        portfolioLine(p, "2026-10-05T03:00:00.000Z", 10),
        portfolioLine(p, "2026-10-06T03:00:00.000Z", 20),
        portfolioLine(p, "2026-10-07T03:00:00.000Z", 30),
      ],
    });

    const first = await queryPortfolioValueRecords(db, userId, {
      subjectId: p,
      view: "page",
      before: null,
      limit: 2,
    });
    const second = await queryPortfolioValueRecords(db, userId, {
      subjectId: p,
      view: "page",
      before: parseValueRecordCursor(valueRecordCursor(first.records.at(-1)!)),
      limit: 2,
    });

    expect(first.records.map((r) => r.totalValue)).toEqual([30, 20]);
    expect(first.hasMore).toBe(true);
    expect(second).toMatchObject({ hasMore: false });
    expect(second.records.map((r) => r.totalValue)).toEqual([10]);
  });
});

describe("queryAccountValueRecords — one month", () => {
  it("reads the KST month's lines and each account's last line before it, in time order", async () => {
    const userId = await createTestUser();
    const a = randomUUID();
    const b = randomUUID();
    await saveValueRecords(db, userId, {
      accounts: [
        accountLine(a, "2026-09-30T03:00:00.000Z", 1),
        accountLine(a, "2026-10-20T03:00:00.000Z", 2),
        // 11/1 00:30 KST — 11월.
        accountLine(a, "2026-10-31T15:30:00.000Z", 3),
        accountLine(a, "2026-11-30T14:30:00.000Z", 4),
        // 12/1 00:30 KST — 12월.
        accountLine(a, "2026-11-30T15:30:00.000Z", 5),
        accountLine(b, "2026-11-10T03:00:00.000Z", 6),
      ],
    });

    const { records } = await queryAccountValueRecords(db, userId, {
      subjectId: a,
      view: "month",
      month: "2026-11",
    });

    expect(records.map((r) => r.totalValue)).toEqual([2, 3, 4]);
  });

  it("reads only the month when nothing came before it", async () => {
    const userId = await createTestUser();
    const a = randomUUID();
    await saveValueRecords(db, userId, {
      accounts: [accountLine(a, "2026-11-10T03:00:00.000Z", 7)],
    });

    const { records } = await queryAccountValueRecords(db, userId, {
      subjectId: a,
      view: "month",
      month: "2026-11",
    });

    expect(records.map((r) => r.totalValue)).toEqual([7]);
  });
});

describe("queryPortfolioValueRecords — one month", () => {
  it("reads the asked portfolio's month and its last line before it", async () => {
    const userId = await createTestUser();
    const p = randomUUID();
    await saveValueRecords(db, userId, {
      portfolios: [
        portfolioLine(p, "2026-10-10T03:00:00.000Z", 1),
        portfolioLine(p, "2026-10-20T03:00:00.000Z", 2),
        portfolioLine(p, "2026-11-10T03:00:00.000Z", 3),
        portfolioLine(randomUUID(), "2026-11-11T03:00:00.000Z", 9),
      ],
    });

    const { records } = await queryPortfolioValueRecords(db, userId, {
      subjectId: p,
      view: "month",
      month: "2026-11",
    });

    expect(records.map((r) => r.totalValue)).toEqual([2, 3]);
  });
});

describe("queryTotalValueRecords", () => {
  const total = (date: string, value: number) =>
    totalValueRecord(date, `${date}T14:59:00.000Z`, { investments: { value, principal: 0 } });

  async function userWithTotals() {
    const userId = await createTestUser();
    await saveValueRecords(db, userId, {
      totals: [
        total("2026-09-30", 1),
        total("2026-10-05", 2),
        total("2026-10-31", 3),
        total("2026-11-01", 4),
        total("2026-11-30", 5),
        total("2026-12-01", 6),
      ],
    });
    return userId;
  }

  it("reads every total by date without a view", async () => {
    const userId = await userWithTotals();
    const records = await queryTotalValueRecords(db, userId, { only: "totals", view: "all" });
    expect(records.map((r) => r.totalValue)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("keeps each month's last day for the monthly view", async () => {
    const userId = await userWithTotals();
    const records = await queryTotalValueRecords(db, userId, { only: "totals", view: "monthly" });
    expect(records.map((r) => r.date)).toEqual([
      "2026-09-30",
      "2026-10-31",
      "2026-11-30",
      "2026-12-01",
    ]);
  });

  it("reads the month and the last day before it", async () => {
    const userId = await userWithTotals();
    const records = await queryTotalValueRecords(db, userId, {
      only: "totals",
      view: "month",
      month: "2026-11",
    });
    expect(records.map((r) => r.date)).toEqual(["2026-10-31", "2026-11-01", "2026-11-30"]);
  });

  it("does not read another user's totals", async () => {
    await userWithTotals();
    const other = await createTestUser();
    expect(await queryTotalValueRecords(db, other, { only: "totals", view: "monthly" })).toEqual(
      []
    );
  });
});
