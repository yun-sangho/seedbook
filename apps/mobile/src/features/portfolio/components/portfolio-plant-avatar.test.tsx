import { PlantAvatar } from "@mobile/features/garden/components/plant-avatar";
import { POT_COLORS } from "@mobile/features/garden/plant-3d/plant-options";
import { kindForPortfolio, potForPortfolio } from "@mobile/features/garden/utils/garden-home";
import type { PlantKind, PlantStage } from "@mobile/features/portfolio/types/types";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PortfolioPlantAvatar } from "./portfolio-plant-avatar";

const REACHED_AT = "2026-11-01T00:00:00.000Z";

/**
 * 진행 중 목표 하나를 가진 포트폴리오 — `growthStage` 개 단계를 이뤘고 다음 단계를 향한다. `ripe` 면 다섯
 * 단계를 모두 이뤄 열매가 열렸다.
 */
const look = (
  id: string,
  growthStage: PlantStage,
  { plantKind = null, ripe = false }: { plantKind?: PlantKind | null; ripe?: boolean } = {}
) => {
  const reached = ripe ? 5 : growthStage;
  return {
    id,
    goals: [
      {
        id: `${id}-goal`,
        seq: 1,
        stages: [1, 2, 3, 4, 5].map((step) => ({
          amount: step * 10_000,
          reachedAt: step <= reached ? REACHED_AT : null,
        })),
        startValue: null,
        startedAt: REACHED_AT,
        endedAt: null,
        plantKind,
        increaseUnit: null,
        increaseValue: null,
        wishes: [],
      },
    ],
  };
};

describe("PortfolioPlantAvatar", () => {
  it("paints the pot in the same color the garden uses for this portfolio", () => {
    const { container } = render(<PortfolioPlantAvatar portfolio={look("p-42", 1)} size={40} />);
    expect(container.innerHTML).toContain(POT_COLORS[potForPortfolio("p-42")].body);
  });

  it.each(["tree", "fern"] as const)("draws the %s this portfolio grows in the garden", (kind) => {
    const portfolioId =
      Array.from({ length: 100 }, (_, i) => `p-${i}`).find((id) => kindForPortfolio(id) === kind) ??
      "";
    const withoutIds = (html: string) => html.replace(/_r_\w+_/g, "");
    const avatar = render(
      <PortfolioPlantAvatar portfolio={look(portfolioId, 3)} size={40} />
    ).container.querySelector("svg")?.outerHTML;
    const expected = render(
      <PlantAvatar stage="tree" pot={potForPortfolio(portfolioId)} kind={kind} size={40} />
    ).container.innerHTML;
    expect(withoutIds(avatar ?? "")).toBe(withoutIds(expected));
  });

  it("draws an empty pot for a portfolio without a goal in progress", () => {
    const withoutIds = (html: string) => html.replace(/_r_\w+_/g, "");
    const avatar = render(
      <PortfolioPlantAvatar portfolio={{ id: "p1", goals: [] }} size={40} />
    ).container.querySelector("svg")?.outerHTML;
    const expected = render(
      <PlantAvatar
        stage="seed"
        pot={potForPortfolio("p1")}
        kind={kindForPortfolio("p1")}
        empty
        size={40}
      />
    ).container.innerHTML;
    expect(withoutIds(avatar ?? "")).toBe(withoutIds(expected));
  });

  it("draws the plant at its growth stage", () => {
    const shapes = (stage: 0 | 4) =>
      render(
        <PortfolioPlantAvatar portfolio={look("p1", stage)} size={40} />
      ).container.querySelectorAll("path, circle, ellipse, line").length;
    expect(shapes(4)).toBeGreaterThan(shapes(0));
  });

  it("draws the kind chosen at planting and the ripe fruit", () => {
    const withoutIds = (html: string) => html.replace(/_r_\w+_/g, "");
    const avatar = render(
      <PortfolioPlantAvatar
        portfolio={look("p1", 4, { plantKind: "fern", ripe: true })}
        size={40}
      />
    ).container.querySelector("svg")?.outerHTML;
    const expected = render(
      <PlantAvatar stage="bloom" pot={potForPortfolio("p1")} kind="fern" ripe size={40} />
    ).container.innerHTML;
    expect(withoutIds(avatar ?? "")).toBe(withoutIds(expected));
  });

  it("marks a portfolio that needs rebalancing with the garden's ! badge", () => {
    render(<PortfolioPlantAvatar portfolio={look("p1", 2)} size={40} needsRebalance />);
    expect(screen.getByRole("img", { name: "기준 벗어남" })).toBeTruthy();
  });

  it("shows no badge otherwise", () => {
    render(<PortfolioPlantAvatar portfolio={look("p1", 2)} size={40} />);
    expect(screen.queryByRole("img", { name: "기준 벗어남" })).toBeNull();
  });
});
