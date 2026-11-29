import { fileURLToPath } from "node:url";
import { vanillaExtractPlugin } from "@vanilla-extract/vite-plugin";
import { defineConfig } from "vitest/config";

const sibling = (dir: string) => fileURLToPath(new URL(`../${dir}`, import.meta.url));

export default defineConfig({
  // 화면 테스트가 .css.ts 를 불러오므로 vanilla-extract 를 그대로 돌린다(Next 플러그인은 vitest 에서 못 쓴다).
  plugins: [vanillaExtractPlugin()],
  resolve: {
    // subpath imports only (e.g. @yk/bridge/protocol); no index file
    alias: {
      "@yk/bridge": sibling("bridge"),
      "@yk/quiz-core": sibling("quiz-core"),
      "@yk/quiz-state": sibling("quiz-state"),
      "@yk/telemetry": sibling("telemetry"),
    },
  },
  test: { include: ["src/**/*.test.ts", "src/**/*.test.tsx", "server/**/*.test.ts", "smoke/**/*.test.ts"] },
});
