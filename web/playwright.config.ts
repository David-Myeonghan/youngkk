import { defineConfig, devices } from "@playwright/test";
import { PREVIEW_ADMIN_TOKEN, PREVIEW_STATS_TOKEN, previewCommand } from "./e2e/preview";

const PORT = 4173;
/** 시험이 여는 로컬 미리 보기 주소. 스크립트(fetch)로 부르는 시험도 이 값을 쓴다. */
export const BASE_URL = `http://localhost:${PORT}`;
/** 로컬 미리 보기의 통계 토큰. 배포용 값이 아니다. */
export const E2E_STATS_TOKEN = PREVIEW_STATS_TOKEN;
/** 로컬 미리 보기의 관리 토큰. 배포용 값이 아니다. */
export const E2E_ADMIN_TOKEN = PREVIEW_ADMIN_TOKEN;

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.spec.ts",
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  use: {
    baseURL: BASE_URL,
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
  // npm run preview 와 같은 명령(e2e/preview.ts)을 이 포트로 띄운다. 실서버와 같은 런타임(workerd)이고 next dev 가 아니다.
  // staging 과 같은 모양(NOINDEX · 정적 파일의 noindex 규칙)이라, 이미 떠 있는 npm run preview 를 다시 써도 확인 목록이 같은 것을 본다.
  webServer: {
    command: previewCommand(PORT),
    cwd: import.meta.dirname,
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 300_000,
  },
});
