import { describe, expect, it } from "vitest";
import {
  accountFixture,
  filledOrder,
  openOrder,
  sessionFixture,
  taskFixture,
} from "../testing/fixtures";
import { rebalancingLiveCard } from "./live-card";

const sell = taskFixture({
  id: "sell",
  name: "KODEX 미국S&P500",
  action: "sell",
  quantity: 175,
  price: 22_730,
  amount: 175 * 22_730,
});
const bond = taskFixture({
  id: "bond",
  name: "TIGER 미국채10년선물",
  action: "buy",
  quantity: 169,
  price: 11_800,
  amount: 169 * 11_800,
});
const gold = taskFixture({
  id: "gold",
  name: "TIGER KRX금현물",
  action: "buy",
  quantity: 169,
  price: 11_800,
  amount: 169 * 11_800,
});

function session(tasks = [sell, bond, gold]) {
  return sessionFixture({
    id: "s1",
    accounts: [accountFixture({ accountName: "ISA 계좌" })],
    tasks,
  });
}

function card(
  tasks = [sell, bond, gold],
  extra: { focusTaskId?: string; available?: number } = {}
) {
  const s = session(tasks);
  return rebalancingLiveCard({
    session: s,
    tasks: s.tasks,
    available: extra.available ?? null,
    showDetails: true,
    focusTaskId: extra.focusTaskId ?? null,
  });
}

describe("rebalancingLiveCard", () => {
  it("shows one trade with its account, share price, quantity, side and step number, starting at the sell", () => {
    expect(card()).toEqual({
      sessionId: "s1",
      path: "/rebalancing/sessions/s1",
      title: "ISA 계좌 리밸런싱 중",
      account: "ISA 계좌",
      done: 0,
      total: 3,
      remaining: 3,
      remainingLabels: ["다 끝남", "남은 1건", "남은 2건", "남은 3건"],
      item: {
        name: "KODEX 미국S&P500",
        ticker: "sell",
        action: "sell",
        actionLabel: "매도",
        quantity: "175주",
        signedQuantity: "-175",
        price: "주당 22,730원",
        status: "",
        done: false,
        position: "1/3",
      },
      headline: "",
      detail: "",
    });
  });

  it("shows the trade the app's steps screen is on, even a finished one", () => {
    const shown = card([{ ...sell, orders: [filledOrder(175, 22_730)] }, bond, gold], {
      focusTaskId: "sell",
    });

    expect(shown.item).toMatchObject({
      name: "KODEX 미국S&P500",
      price: "주당 22,730원",
      status: "끝남",
      done: true,
      position: "1/3",
    });
  });

  it("shows what is left of an open order at its order price, signed as a buy", () => {
    const shown = card([bond], { focusTaskId: "bond" });
    expect(shown.item).toMatchObject({ signedQuantity: "+169" });

    const ordered = card([{ ...bond, orders: [openOrder(169, 11_830, 69)] }]);
    expect(ordered.item).toMatchObject({
      quantity: "100주",
      price: "주당 11,830원",
      status: "주문함",
      done: false,
    });
  });

  it("without a pick in the app, shows the trade the steps screen recommends", () => {
    const shown = card(
      [
        { ...sell, orders: [filledOrder(175, 22_730)] },
        { ...bond, orders: [openOrder(169, 11_830)] },
        gold,
      ],
      { available: 10_000_000 }
    );

    // 남은 것: 미국채(주문함), 금현물(대기) — 다음 할 일은 금현물 매수.
    expect(shown.item).toMatchObject({ name: "TIGER KRX금현물", position: "3/3" });
  });

  it("shows the planned amount when the trade was planned without a price", () => {
    const shown = card([taskFixture({ id: "x", name: "무시세", amount: 50_000 })]);

    expect(shown.item).toMatchObject({ quantity: "", price: "총 50,000원" });
  });

  it("hides stock names and quantities, keeping only how many trades remain", () => {
    const s = session();
    const hidden = rebalancingLiveCard({
      session: s,
      tasks: s.tasks,
      available: null,
      showDetails: false,
    });

    expect(hidden.item).toBeNull();
    expect(hidden.headline).toBe("남은 거래 3건");
    expect(JSON.stringify(hidden)).not.toContain("TIGER");
  });

  it("asks to finish once every trade is filled", () => {
    expect(card([{ ...sell, orders: [filledOrder(175, 22_730)] }])).toMatchObject({
      done: 1,
      total: 1,
      remaining: 0,
      item: null,
      headline: "모든 거래를 마쳤어요",
      detail: "눌러서 리밸런싱을 마무리하세요",
    });
  });
});
