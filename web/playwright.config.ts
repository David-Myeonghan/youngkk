import { defineConfig, devices } from "@playwright/test";

const PORT = 4173;

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.spec.ts",
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
        locale: "ko-KR",
        timezoneId: "Asia/Seoul",
      },
    },
  ],
  // Next 빌드 → OpenNext 묶기 → workerd 로 띄운다. 실서버와 같은 런타임에서 돌린다(next dev 가 아니다).
  webServer: {
    command: `npm run cf:build && npx opennextjs-cloudflare preview --port ${PORT}`,
    cwd: import.meta.dirname,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 300_000,
  },
});
