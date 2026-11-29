import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "scripts/**/*.test.ts"],
    // 카탈로그 컴파일(inlang SDK)은 처음 한 번 몇 초 걸린다.
    testTimeout: 30_000,
  },
});
