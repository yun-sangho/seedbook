// @vitest-environment jsdom
import * as THREE from "three";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildPlant } from "./build-plant";
import { DEFAULT_PLANT_OPTIONS, type PlantOptions, type PlantStage } from "./plant-options";
import { REBALANCE_BADGE_KEY } from "./rebalance-badge";

// jsdom 에는 2D 캔버스가 없다 (그림자·배지·반짝임 텍스처는 빈 캔버스로 만들어진다).
beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});
afterEach(() => {
  vi.restoreAllMocks();
});

const PX = 0.002;

function fern(overrides: Partial<PlantOptions> = {}) {
  return buildPlant({ ...DEFAULT_PLANT_OPTIONS, kind: "fern", ...overrides });
}

function meshes(root: THREE.Object3D): THREE.Mesh[] {
  const found: THREE.Mesh[] = [];
  root.traverse((node) => {
    if (node instanceof THREE.Mesh) found.push(node);
  });
  return found;
}

function triangles(root: THREE.Object3D): number {
  return meshes(root).reduce((sum, mesh) => {
    const geometry = mesh.geometry;
    return sum + (geometry.index?.count ?? geometry.getAttribute("position").count) / 3;
  }, 0);
}

function body(root: THREE.Group): THREE.Object3D {
  const group = root.children.find(
    (child) => child instanceof THREE.Group && child.children.length > 0
  );
  if (!group) throw new Error("body not found");
  return group;
}

/** 금꽃 (목표를 이루면 핀다). */
function goldFlowers(root: THREE.Object3D): THREE.Object3D[] {
  const found: THREE.Object3D[] = [];
  root.updateMatrixWorld(true);
  root.traverse((node) => {
    if (node.name === "gold-flower") found.push(node);
  });
  return found;
}

function hiddenCount(root: THREE.Object3D): number {
  let count = 0;
  root.traverse((node) => {
    if (!node.visible) count++;
  });
  return count;
}

/** 보이는 잎줄기(정점 색) 의 빨강 평균 — 초록이 누렇게·금빛으로 바뀌면 커진다. */
function meanVertexRed(root: THREE.Object3D): number {
  let sum = 0;
  let count = 0;
  root.traverseVisible((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    const color = node.geometry.getAttribute("color");
    if (!color) return;
    for (let i = 0; i < color.count; i++) sum += color.getX(i);
    count += color.count;
  });
  return sum / count;
}

function bounds(root: THREE.Object3D) {
  root.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(root);
}

describe("buildPlant (fern)", () => {
  it("plants a seed the same size as the tree's seed", () => {
    const size = (box: THREE.Box3) => box.getSize(new THREE.Vector3());
    const tree = size(bounds(buildPlant({ ...DEFAULT_PLANT_OPTIONS, stage: "seed" }).root));
    expect(size(bounds(fern({ stage: "seed" }).root))).toEqual(tree);
  });

  it("colors its seed differently from the tree's seed so the kind shows from the start", () => {
    const colors = (root: THREE.Object3D) =>
      new Set(
        meshes(root).flatMap((mesh) => {
          const material = mesh.material as THREE.Material & { color?: THREE.Color };
          return material.color ? [material.color.getHexString()] : [];
        })
      );
    const tree = colors(buildPlant({ ...DEFAULT_PLANT_OPTIONS, stage: "seed" }).root);
    const fernColors = colors(fern({ stage: "seed" }).root);
    expect([...fernColors].some((c) => !tree.has(c))).toBe(true);
  });

  it("spreads wider and fuller from sprout to the full fern", () => {
    const stages: PlantStage[] = ["sprout", "sapling", "tree", "bloom"];
    const widths = stages.map((stage) => {
      const box = bounds(fern({ stage }).root);
      return box.max.x - box.min.x;
    });
    const weights = stages.map((stage) => triangles(fern({ stage }).root));
    for (let i = 1; i < stages.length; i++) {
      expect(widths[i]).toBeGreaterThan((widths[i - 1] ?? 0) - 0.01);
      expect(weights[i]).toBeGreaterThan(weights[i - 1] ?? 0);
    }
  });

  it("lets the full fern's fronds hang over the pot edge", () => {
    const box = bounds(fern({ stage: "bloom" }).root);
    // 화분 테두리 반지름은 0.58.
    expect(box.max.x).toBeGreaterThan(1);
    expect(box.min.y).toBeGreaterThan(-0.01);
  });

  it("draws each frond in one draw call instead of one per leaflet", () => {
    // 꽃 단계 고사리는 잎줄기 17개에 작은 잎이 잎줄기마다 40개 넘게 붙는다.
    expect(meshes(fern({ stage: "bloom" }).root).length).toBeLessThan(40);
  });

  it("has no flowers before the goal is reached (ferns do not flower)", () => {
    const flowers = (stage: PlantStage, ripe: boolean) =>
      goldFlowers(fern({ stage, ripe }).root).length;
    expect(flowers("tree", false)).toBe(0);
    expect(flowers("bloom", false)).toBe(0);
    expect(flowers("tree", true)).toBe(0);
  });

  it("blooms with eight to ten small gold flowers once the goal is reached", () => {
    for (const seed of [1, 7, 42]) {
      const count = goldFlowers(fern({ stage: "bloom", ripe: true, seed }).root).length;
      expect(count, `seed ${seed}`).toBeGreaterThanOrEqual(8);
      expect(count, `seed ${seed}`).toBeLessThanOrEqual(10);
    }
  });

  it("spreads the gold flowers from the start of the fronds to their ends", () => {
    const built = fern({ stage: "bloom", ripe: true });
    const box = bounds(built.root);
    const reach = goldFlowers(built.root).map((flower) => {
      const at = flower.getWorldPosition(new THREE.Vector3());
      expect(box.containsPoint(at)).toBe(true);
      return Math.hypot(at.x, at.z);
    });
    // 가운데 가까이(잎줄기 시작)부터 화분 테두리(0.58) 훨씬 밖(늘어진 끝)까지.
    expect(Math.min(...reach)).toBeLessThan(0.45);
    expect(Math.max(...reach)).toBeGreaterThan(0.9);
  });

  it("puts the gold flowers on different fronds", () => {
    const built = fern({ stage: "bloom", ripe: true });
    const fronds = new Set(goldFlowers(built.root).map((flower) => flower.parent));
    expect(fronds.size).toBe(goldFlowers(built.root).length);
  });

  it("keeps the fern's shape when the gold flowers bloom", () => {
    const fronds = (ripe: boolean) =>
      meshes(fern({ stage: "bloom", ripe }).root)
        .filter((mesh) => mesh.parent?.name !== "gold-flower" && mesh.name === "")
        .map((mesh) => mesh.getWorldPosition(new THREE.Vector3()).toArray().join(","));
    expect(fronds(true)).toEqual(fronds(false));
  });

  it("hangs its fronds lower as it wilts without shrinking the stage", () => {
    const fresh = bounds(fern({ stage: "tree", wilt: 0 }).root);
    const wilted = bounds(fern({ stage: "tree", wilt: 0.7 }).root);
    expect(wilted.max.y).toBeLessThan(fresh.max.y);
    expect(wilted.max.x - wilted.min.x).toBeGreaterThan((fresh.max.x - fresh.min.x) * 0.8);
  });

  it("yellows its fronds as it wilts", () => {
    expect(meanVertexRed(fern({ stage: "tree", wilt: 0.35 }).root)).toBeGreaterThan(
      meanVertexRed(fern({ stage: "tree", wilt: 0 }).root)
    );
  });

  it("sheds about 30% of the fronds only from the last wilt step", () => {
    // 고사리 단계 잎줄기 11개 → 3개
    expect(hiddenCount(fern({ stage: "tree", wilt: 0.7 }).root)).toBe(0);
    expect(hiddenCount(fern({ stage: "tree", wilt: 1 }).root)).toBe(3);
  });

  it("keeps its colors in the rain", () => {
    expect(meanVertexRed(fern({ stage: "tree", rain: 0.5 }).root)).toBe(
      meanVertexRed(fern({ stage: "tree" }).root)
    );
  });

  it("sways the same in the rain, like the tree", () => {
    const range = (built: ReturnType<typeof fern>) => {
      const samples: number[] = [];
      for (let t = 0; t < 4; t += 0.02) {
        built.update(t, PX);
        samples.push(body(built.root).rotation.z);
      }
      return Math.max(...samples) - Math.min(...samples);
    };
    expect(range(fern({ stage: "tree", rain: 1 }))).toBe(range(fern({ stage: "tree" })));
  });

  it("tilts and shows the badge when rebalancing is needed, like the tree", () => {
    const upright = fern({ stage: "tree" });
    const tilted = fern({ stage: "tree", needsRebalance: true });
    upright.update(0, PX);
    tilted.update(0, PX);
    expect(Math.abs(body(tilted.root).rotation.z)).toBeGreaterThan(
      Math.abs(body(upright.root).rotation.z) + 0.2
    );
    const badges: THREE.Object3D[] = [];
    tilted.root.traverse((node) => {
      if (node.userData[REBALANCE_BADGE_KEY]) badges.push(node);
    });
    expect(badges.length).toBeGreaterThan(0);
  });

  it("releases frond geometry on dispose", () => {
    const built = fern({ stage: "bloom" });
    const frond = meshes(built.root).find((mesh) => mesh.geometry.getAttribute("color"));
    const onDispose = vi.fn();
    frond?.geometry.addEventListener("dispose", onDispose);
    built.dispose();
    expect(onDispose).toHaveBeenCalled();
  });
});
