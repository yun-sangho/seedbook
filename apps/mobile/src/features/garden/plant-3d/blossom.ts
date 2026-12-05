import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { wiltSag } from "./plant-options";

/**
 * 목표를 이룬(꽃 단계까지 자란) 식물에 피는 금꽃. 나무·고사리가 같은 꽃을 쓴다 — 종류가 달라도 "금꽃 = 목표
 * 달성" 이 한눈에 같게 읽히도록. 금꽃은 은은하게 스스로 빛나며 일렁이고, 꽃마다 네 갈래 별 반짝이 셋이 번갈아
 * 짧게 번쩍인다.
 *
 * 그리기를 줄이려고 꽃 하나는 세 번에 그린다: 꽃잎 다섯 장(지오메트리 하나로 합침)·가운데·반짝이 셋(지오메트리
 * 하나, 깜빡임은 셰이더가 시간으로 계산). 지오메트리·재질은 식물 하나에서 한 번만 만들어 모든 꽃이 같이 쓴다
 * (반짝이 지오메트리만 꽃마다 — 깜빡이는 때를 꽃마다 다르게).
 */

export const GOLD_FLOWER_COLORS = {
  petal: "#FFD84A",
  petalGlow: "#B88600",
  center: "#F0A81E",
  centerGlow: "#7A4C00",
  wilted: "#C9B6A6",
  sparkle: "#FFFBE0",
} as const;

const PETAL_COUNT = 5;
const PETAL_RING = 0.08;
const PETAL_RADIUS = 0.075;
const CENTER_RADIUS = 0.05;
/** 반짝이 별 하나의 반지름(긴 갈래 끝까지 ≈ 0.035 × 1.8)과 꽃에서 떨어진 거리. */
const SPARKLE_SIZE = 0.035;
const SPARKLE_RING = 0.12;
const SPARKLES_PER_FLOWER = 3;
/** 깜빡임 빠르기(라디안/초)와, sin 이 이 값을 넘을 때만 보인다 (낮을수록 자주·오래). */
const SPARKLE_SPEED = 4.2;
const SPARKLE_THRESHOLD = 0.05;
/** 반짝이를 카메라 쪽으로 띄우는 거리 — 잎 뭉치·잎줄기에 묻히지 않게. */
const SPARKLE_LIFT = 0.1;
/** 금꽃이 스스로 빛나는 세기의 일렁임 (가운데 값 ± 폭). */
const GLOW_BASE = 0.85;
const GLOW_SWING = 0.45;
const GLOW_SPEED = 3.2;
/** 카메라를 보게 돌리는 꽃이 위로 젖히는 각 (라디안) — 위에서 내려다보는 카메라에 꽃 얼굴이 보이게. */
const FACE_CAMERA_TILT = 0.55;

const UP = new THREE.Vector3(0, 1, 0);

/** 색 → 재질. `emissive` 를 주면 그 색으로 스스로 빛나는 재질 (같은 색·빛이면 같은 재질을 돌려주는 캐시면 좋다). */
export type BlossomMaterial = (
  color: THREE.Color,
  options?: { emissive?: THREE.Color }
) => THREE.Material;

export interface GoldFlowers {
  /**
   * `normal` 쪽을 보고 피는 금꽃 하나를 `parent` 에 단다. `faceCamera` 면 `normal` 대신 늘 카메라 쪽으로 (조금 위를
   * 보게) 얼굴을 돌린다 — 잎줄기에 눕는 고사리 꽃이 어느 쪽에서도 보이게.
   */
  add(
    parent: THREE.Object3D,
    position: THREE.Vector3,
    normal: THREE.Vector3,
    options?: { faceCamera?: boolean }
  ): void;
  /** 매 프레임 (초 단위 시간) — 빛 일렁임·반짝임. */
  update(time: number): void;
  dispose(): void;
}

/**
 * @param material 색 → 재질 (같은 색이면 같은 재질을 돌려주는 캐시면 더 좋다).
 * @param track 다 쓰면 dispose 할 지오메트리로 등록한다.
 * @param size 꽃 크기 배율 (고사리는 작게).
 */
export function createGoldFlowers(
  wilt: number,
  material: BlossomMaterial,
  track: (geometry: THREE.BufferGeometry) => void,
  { size = 1 }: { size?: number } = {}
): GoldFlowers {
  const petalGeo = track3(track, petalsGeometry());
  const centerGeo = track3(track, new THREE.SphereGeometry(CENTER_RADIUS, 20, 14));
  const fade = clamp01(wilt * 0.6);
  // 시들면 바래고 덜 빛난다.
  const petalMat = material(
    new THREE.Color(GOLD_FLOWER_COLORS.petal).lerp(
      new THREE.Color(GOLD_FLOWER_COLORS.wilted),
      fade
    ),
    { emissive: new THREE.Color(GOLD_FLOWER_COLORS.petalGlow).multiplyScalar(1 - fade) }
  ) as THREE.MeshToonMaterial;
  const centerMat = material(new THREE.Color(GOLD_FLOWER_COLORS.center), {
    emissive: new THREE.Color(GOLD_FLOWER_COLORS.centerGlow).multiplyScalar(1 - fade),
  });
  const time = { value: 0 };
  const sparkleMat = sparkleMaterial(time);
  const flowerScale = (1 - wiltSag(wilt) * 0.25) * size;
  let count = 0;

  return {
    add(parent, position, normal, { faceCamera = false } = {}) {
      const flower = new THREE.Group();
      flower.name = "gold-flower";
      flower.position.copy(position);
      flower.quaternion.setFromUnitVectors(UP, normal);
      flower.scale.setScalar(flowerScale);
      const petals = new THREE.Mesh(petalGeo, petalMat);
      const center = new THREE.Mesh(centerGeo, centerMat);
      center.position.y = 0.02;
      flower.add(petals, center);
      parent.add(flower);
      // 꽃잎은 위(+Y)를 보므로 카메라 쪽으로 세운 뒤 조금 위로 젖힌다.
      if (faceCamera) {
        petals.onBeforeRender = faceCameraHook(flower, parent, Math.PI / 2 - FACE_CAMERA_TILT);
      }

      const sparkles = new THREE.Mesh(
        track3(track, sparklesGeometry(count * 2.3 + position.x * 7 + position.z * 5)),
        sparkleMat
      );
      sparkles.name = "gold-flower-sparkles";
      sparkles.position.copy(position).addScaledVector(normal, SPARKLE_LIFT * size);
      sparkles.scale.setScalar(size);
      // 셰이더가 별을 키우고 줄이므로 지오메트리 상자로 잘라내지 않는다.
      sparkles.frustumCulled = false;
      // 반짝이는 XY 평면이라 그대로 카메라를 보게 돌린다.
      sparkles.onBeforeRender = faceCameraHook(sparkles, parent, 0);
      parent.add(sparkles);
      count++;
    },
    update(t) {
      time.value = t;
      petalMat.emissiveIntensity = GLOW_BASE + GLOW_SWING * Math.sin(t * GLOW_SPEED);
    },
    dispose() {
      sparkleMat.dispose();
    },
  };
}

function track3<T extends THREE.BufferGeometry>(
  track: (geometry: THREE.BufferGeometry) => void,
  geometry: T
): T {
  track(geometry);
  return geometry;
}

/** 꽃잎 다섯 장 (납작한 구) — 원을 따라 놓아 지오메트리 하나로. */
function petalsGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let p = 0; p < PETAL_COUNT; p++) {
    const a = (p / PETAL_COUNT) * Math.PI * 2;
    parts.push(
      new THREE.SphereGeometry(PETAL_RADIUS, 20, 14)
        .scale(1, 0.45, 1)
        .translate(Math.cos(a) * PETAL_RING, 0, Math.sin(a) * PETAL_RING)
    );
  }
  const merged = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return merged;
}

/**
 * 꽃 둘레 반짝이 셋 (XY 평면 — 카메라를 보게 돌린다). 별은 세로·가로로 길쭉한 마름모 둘을 겹친 네 갈래이고,
 * 꼭짓점마다 별 가운데(`aCenter`)와 깜빡이는 때(`aPhase`)를 적어 셰이더가 시간에 따라 별을 키우고 줄인다.
 */
function sparklesGeometry(phase: number): THREE.BufferGeometry {
  const stars: THREE.BufferGeometry[] = [];
  for (let k = 0; k < SPARKLES_PER_FLOWER; k++) {
    const a = (k / SPARKLES_PER_FLOWER) * Math.PI * 2 + 0.6 + phase;
    const radius = SPARKLE_RING * (k % 2 ? 1.25 : 1);
    const center = new THREE.Vector3(Math.cos(a) * radius, Math.sin(a) * radius, 0);
    const star = mergeGeometries([
      new THREE.OctahedronGeometry(SPARKLE_SIZE, 0).scale(0.45, 1.8, 0.45),
      new THREE.OctahedronGeometry(SPARKLE_SIZE, 0).scale(1.8, 0.45, 0.45),
    ]).translate(center.x, center.y, center.z);
    const n = star.getAttribute("position").count;
    star.setAttribute(
      "aCenter",
      new THREE.Float32BufferAttribute(
        Array.from({ length: n }, () => [center.x, center.y, center.z]).flat(),
        3
      )
    );
    star.setAttribute(
      "aPhase",
      new THREE.Float32BufferAttribute(new Array(n).fill(k * 2.3 + phase), 1)
    );
    stars.push(star);
  }
  const merged = mergeGeometries(stars);
  for (const star of stars) star.dispose();
  return merged;
}

/** 반짝이 재질 — 별마다 `aPhase` 로 때를 달리해 짧게 번쩍이고 오래 쉰다. */
function sparkleMaterial(time: { value: number }): THREE.MeshBasicMaterial {
  const material = new THREE.MeshBasicMaterial({ color: GOLD_FLOWER_COLORS.sparkle });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = time;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
attribute vec3 aCenter;
attribute float aPhase;
uniform float uTime;`
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
float twinkle = max(0.0, sin(uTime * ${SPARKLE_SPEED.toFixed(1)} + aPhase) - ${SPARKLE_THRESHOLD.toFixed(2)}) / ${(1 - SPARKLE_THRESHOLD).toFixed(2)};
transformed = aCenter + (transformed - aCenter) * twinkle;`
      );
  };
  return material;
}

const parentQuat = new THREE.Quaternion();
const facing = new THREE.Quaternion();
const facingEuler = new THREE.Euler(0, 0, 0, "YXZ");
const objectPos = new THREE.Vector3();
const cameraPos = new THREE.Vector3();

/**
 * 그리기 직전에 `object` 의 +Z 를 카메라 쪽으로 돌린다 (세로축으로만, X 축으로는 `pitch` 만큼 기울인 채). 부모가
 * 흔들려도 세상 기준으로 맞춘다.
 */
function faceCameraHook(
  object: THREE.Object3D,
  parent: THREE.Object3D,
  pitch: number
): THREE.Object3D["onBeforeRender"] {
  return (_renderer, _scene, camera) => {
    object.getWorldPosition(objectPos);
    cameraPos.setFromMatrixPosition(camera.matrixWorld);
    facingEuler.set(pitch, Math.atan2(cameraPos.x - objectPos.x, cameraPos.z - objectPos.z), 0);
    facing.setFromEuler(facingEuler);
    parent.getWorldQuaternion(parentQuat);
    object.quaternion.copy(parentQuat.invert().multiply(facing));
    object.updateMatrixWorld(true);
  };
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}
