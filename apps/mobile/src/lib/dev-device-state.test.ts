import type { PortfolioItem } from "@mobile/features/portfolio/types/types";
import { describe, expect, it } from "vitest";
import { withDevDriftSince } from "./dev-device-state";

const portfolio = (id: string, driftSince: string | null = null) =>
  ({ id, driftSince }) as PortfolioItem;

describe("withDevDriftSince", () => {
  it("sets the drift start of the portfolios the scenario names", () => {
    const next = withDevDriftSince([portfolio("a"), portfolio("b", "2026-12-05T00:00:00.000Z")], {
      b: "2026-11-21T15:00:00.000Z",
    });

    expect(next?.map((p) => p.driftSince)).toEqual([null, "2026-11-21T15:00:00.000Z"]);
  });

  it("waits while none of the named portfolios has arrived", () => {
    expect(withDevDriftSince([portfolio("a")], { b: "2026-11-21T15:00:00.000Z" })).toBeNull();
  });
});
