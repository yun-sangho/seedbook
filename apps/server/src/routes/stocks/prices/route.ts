import { db, schema } from "@seedbook/database";
import { kstDateString } from "@seedbook/domain/kst";
import { resolveUserId } from "@server/lib/auth-server";
import { loadQuotes, type StockRef, stockRefKey } from "@server/lib/stock-quotes/load-quotes";
import {
  type DailyClose,
  type PricePoint,
  pickPricePoint,
} from "@server/lib/stock-quotes/quote-policy";
import { loadKnownStocks, parsePriceItems } from "@server/stocks/stock-prices";
import { and, desc, eq } from "drizzle-orm";

/** `securityType`: 종목 종류 ("stock" | "etf" | "etn" …). 호가 단위를 정할 때 쓴다. 모르면 null. */
type PriceResultItem = StockRef & PricePoint & { securityType: string | null };

async function loadDailyClose({ market, ticker }: StockRef): Promise<DailyClose | null> {
  const rows = await db
    .select({ date: schema.stockPrice.date, close: schema.stockPrice.close })
    .from(schema.stockPrice)
    .where(
      and(eq(schema.stockPrice.stockMarket, market), eq(schema.stockPrice.stockTicker, ticker))
    )
    .orderBy(desc(schema.stockPrice.date))
    .limit(1);

  const row = rows[0];
  return row ? { date: kstDateString(row.date), close: Number(row.close) } : null;
}

export async function POST(request: Request) {
  const userId = await resolveUserId(request);
  if (!userId) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const requested = parsePriceItems((body as { items?: unknown } | null)?.items);
  if (requested === null) {
    return Response.json({ error: "items must be [{ market, ticker }]" }, { status: 400 });
  }
  const securityTypes = await loadKnownStocks(db, requested);
  const items = requested.filter((it) => securityTypes.has(stockRefKey(it.market, it.ticker)));

  if (items.length === 0) {
    return Response.json({ prices: [] });
  }

  const [dailyCloses, quotes] = await Promise.all([
    Promise.all(items.map(loadDailyClose)),
    loadQuotes(items, new Date()),
  ]);

  const prices: PriceResultItem[] = [];
  items.forEach((ref, index) => {
    const point = pickPricePoint(
      dailyCloses[index] ?? null,
      quotes.get(stockRefKey(ref.market, ref.ticker)) ?? null
    );
    if (point) {
      prices.push({
        market: ref.market,
        ticker: ref.ticker,
        ...point,
        securityType: securityTypes.get(stockRefKey(ref.market, ref.ticker)) ?? null,
      });
    }
  });

  return Response.json({ prices });
}
