import { defineConfig, devices } from "@playwright/test";

const PORT = 4173;
/** 시험이 여는 로컬 미리 보기 주소. 스크립트(fetch)로 부르는 시험도 이 값을 쓴다. */
export const BASE_URL = `http://localhost:${PORT}`;
/** 로컬 미리 보기의 통계 토큰. 배포용 값이 아니다(package.json 의 preview 와 같은 값). */
export const E2E_STATS_TOKEN = "e2e-token";
/** 로컬 미리 보기의 관리 토큰. 배포용 값이 아니다(package.json 의 preview 와 같은 값). */
export const E2E_ADMIN_TOKEN = "e2e-admin";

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
  // Next 빌드 → OpenNext 묶기 → workerd 로 띄운다. 실서버와 같은 런타임에서 돌린다(next dev 가 아니다).
  // 확인 목록(e2e/smoke.spec.ts)이 배포와 같은 모양을 보도록 설정 JSON 을 public/ 에 넣고, 로컬 D1 에 표를 만들고,
  // 통계 · 관리 토큰을 준다. 배포 워크플로가 하는 순서와 같다. 단어는 정적 파일이 아니라 D1 에서 라우트가 준다.
  // SITE_ORIGIN 은 실서버 도메인 대신 이 미리 보기 주소로 바꿔, 단어 페이지의 절대 주소가 여기를 가리키게 한다.
  // 확인 목록이 staging 과 같은 것을 보도록 NOINDEX 를 켜고, 정적 파일에도 staging 처럼 noindex 규칙을 더한다(smoke/noindex-assets.ts).
  webServer: {
    command: [
      "npm --prefix .. run build",
      "cp ../dist/config.*.json public/",
      "npm run cf:build",
      "npx tsx smoke/noindex-assets.ts .open-next/assets/_headers",
      "npx wrangler d1 migrations apply yeongkk --local",
      `npx opennextjs-cloudflare preview --port ${PORT} --var STATS_TOKEN:${E2E_STATS_TOKEN} --var ADMIN_TOKEN:${E2E_ADMIN_TOKEN} --var SITE_ORIGIN:${BASE_URL} --var NOINDEX:1`,
    ].join(" && "),
    cwd: import.meta.dirname,
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 300_000,
  },
});
