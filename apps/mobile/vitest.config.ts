/// <reference types="vitest" />

import { mergeConfig } from "vite";
import { defineConfig } from "vitest/config";
import viteConfig from "./vite.config";

/**
 * 테스트 환경은 파일 종류로 가른다 — 파일마다 jsdom 을 띄우는 것이 시간의 절반이었다.
 *
 * - `*.test.ts` (화면 없는 로직): node. window·localStorage·document 같은 브라우저 API 가 꼭 필요한 파일만
 *   머리에 `// @vitest-environment jsdom` 를 단다 (그 주석이 프로젝트 환경보다 앞선다). node 에서
 *   `window is not defined`·`localStorage is not defined` 로 실패하면 이 주석이 빠진 것이다.
 * - `*.test.tsx` (화면): jsdom + `vitest.setup.ts` (jest-dom 매처·ResizeObserver).
 */
export default defineConfig((env) =>
  mergeConfig(viteConfig(env), {
    test: {
      globals: true,
      // SEED 컴포넌트는 자기 CSS 를 import 한다 — Node 가 직접 읽지 못해 Vite 로 변환한다.
      server: { deps: { inline: [/@seed-design\//] } },
      projects: [
        {
          extends: true,
          test: {
            name: "node",
            environment: "node",
            include: ["src/**/*.{test,spec}.ts", "scripts/**/*.test.ts"],
          },
        },
        {
          extends: true,
          test: {
            name: "jsdom",
            environment: "jsdom",
            setupFiles: ["./vitest.setup.ts"],
            include: ["src/**/*.{test,spec}.tsx"],
          },
        },
      ],
    },
  })
);
