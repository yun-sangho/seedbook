import * as THREE from "three";
import { REBALANCE_BADGE_HIT_PX, REBALANCE_BADGE_PX } from "./plant-options";

/** `userData` 표시. 렌더러가 탭한 것이 배지인지 볼 때 쓴다. */
export const REBALANCE_BADGE_KEY = "rebalanceBadge";

/** SEED `IconExclamationmarkTriangleFill` 의 path (viewBox 24) — 2D `RebalanceMark` 와 같은 모양. */
const WARNING_TRIANGLE_PATH =
  "M 9.399 3.516 C 10.553 1.511 13.447 1.511 14.601 3.516 L 22.643 17.505 C 23.793 19.505 22.35 21.999 20.043 22 H 3.957 C 1.65 21.999 0.207 19.504 1.356 17.505 L 9.399 3.516 Z M 12 16.011 C 11.313 16.011 10.75 16.567 10.75 17.261 C 10.75 17.953 11.313 18.51 12 18.511 C 12.687 18.511 13.249 17.953 13.25 17.261 C 13.25 16.567 12.687 16.011 12 16.011 Z M 12 7.057 C 11.448 7.057 11 7.505 11 8.057 V 13.258 C 11 13.81 11.448 14.258 12 14.258 C 12.552 14.258 13 13.81 13 13.258 V 8.057 C 13 7.505 12.552 7.057 12 7.057 Z";
const ICON_VIEWBOX = 24;
const CANVAS_PX = 128;
/** 테마 변수를 못 읽을 때 (테스트·그리기 전) 쓰는 값 — SEED 라이트 테마 값과 비슷하게. */
const FALLBACK_WARNING = "#c26a00";

/** 지금 테마의 SEED `fg.warning`. 캔버스는 CSS 변수를 못 쓰니 값을 읽는다. */
export function rebalanceBadgeColor(): string {
  if (typeof document === "undefined") return FALLBACK_WARNING;
  return (
    getComputedStyle(document.documentElement).getPropertyValue("--seed-color-fg-warning").trim() ||
    FALLBACK_WARNING
  );
}

/** 경고 삼각형 하나 (128×128, 투명 배경) — 2D 배지처럼 원 없이. */
function drawBadge(ctx: CanvasRenderingContext2D) {
  const scale = CANVAS_PX / ICON_VIEWBOX;
  ctx.save();
  ctx.scale(scale, scale);
  ctx.fillStyle = rebalanceBadgeColor();
  ctx.fill(new Path2D(WARNING_TRIANGLE_PATH), "evenodd");
  ctx.restore();
}

/**
 * 리밸런싱 `!` 배지. 화면에서 늘 같은 픽셀 크기로 보이게(`sizeAttenuation: false`) 해 정원 전체에서도
 * 어느 식물인지 바로 보인다. 보이는 배지보다 큰 투명 스프라이트를 겹쳐 누르는 영역을 44px 이상으로 둔다.
 * `y` 는 식물 꼭대기 옆 높이 (식물 root 좌표).
 */
export function createRebalanceBadge(y: number) {
  const canvas = document.createElement("canvas");
  canvas.width = CANVAS_PX;
  canvas.height = CANVAS_PX;
  const ctx = canvas.getContext("2d");
  if (ctx) drawBadge(ctx);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  // 배지는 늘 식물 위에 보이도록 깊이 검사를 끈다.
  const material = new THREE.SpriteMaterial({
    map: texture,
    depthTest: false,
    sizeAttenuation: false,
  });
  const hitMaterial = new THREE.SpriteMaterial({
    transparent: true,
    opacity: 0,
    depthTest: false,
    depthWrite: false,
    sizeAttenuation: false,
  });
  const sprite = new THREE.Sprite(material);
  const hit = new THREE.Sprite(hitMaterial);
  sprite.renderOrder = 10;
  sprite.userData[REBALANCE_BADGE_KEY] = true;
  hit.userData[REBALANCE_BADGE_KEY] = true;
  const group = new THREE.Group();
  group.position.set(0.5, y, 0);
  group.add(sprite, hit);

  return {
    object: group,
    /** `pxToScale`: 화면 1 CSS px 에 해당하는 스프라이트 크기. */
    update(time: number, pxToScale: number) {
      group.position.y = y + Math.sin(time * 2.4) * 0.05;
      const pulse = 1 + Math.max(0, Math.sin(time * 3)) * 0.08;
      sprite.scale.setScalar(REBALANCE_BADGE_PX * pxToScale * pulse);
      hit.scale.setScalar(Math.max(REBALANCE_BADGE_HIT_PX, REBALANCE_BADGE_PX) * pxToScale);
    },
    dispose() {
      texture.dispose();
      material.dispose();
      hitMaterial.dispose();
    },
  };
}
