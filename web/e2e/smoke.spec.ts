// 배포 관문의 확인 목록(smoke/checks.ts)을 로컬 workerd 미리 보기에 진짜 fetch 로 돌린다.
// CI 는 같은 목록을 staging Worker 에 돌리므로, 여기서 통과하지 않는 목록은 배포를 막을 뿐이다.
import { expect, test } from "@playwright/test";
import { E2E_STATS_TOKEN } from "../playwright.config";
import { checks, runChecks } from "../smoke/checks";

const eventBody = () =>
  JSON.stringify({
    anonId: `e2e-origin-${Date.now()}`,
    locale: "ko-KR",
    host: "browser",
    events: [{ name: "app_open", at: Date.now() }],
  });

test("배포 확인 목록이 로컬 미리 보기에서 전부 통과한다", async ({ baseURL }) => {
  const results = await runChecks({ base: baseURL ?? "", fetch, statsToken: E2E_STATS_TOKEN });
  expect(results.map((r) => r.name)).toEqual(checks.map((c) => c.name));
  expect(results.filter((r) => !r.ok)).toEqual([]);
});

test("화면에서 같은 출처로 보낸 이벤트 POST 는 Next 라우트를 지나 204", async ({ page, baseURL }) => {
  await page.goto("/privacy/");
  const sentOrigins: (string | undefined)[] = [];
  page.on("request", async (request) => {
    if (new URL(request.url()).pathname === "/api/events") sentOrigins.push((await request.allHeaders()).origin);
  });
  const status = await page.evaluate(async (body) => {
    const res = await fetch("/api/events", { method: "POST", headers: { "Content-Type": "application/json" }, body });
    return res.status;
  }, eventBody());
  expect(status).toBe(204);
  // 브라우저가 Origin 을 달았는지까지 본다. 안 달았다면 출처 검사를 지난 것이 아니라 건너뛴 것이다.
  await expect.poll(() => sentOrigins).toEqual([new URL(baseURL ?? "").origin]);
});

test("다른 출처의 Origin 을 단 이벤트 POST 는 403 FORBIDDEN_ORIGIN", async ({ request }) => {
  const res = await request.post("/api/events", {
    headers: { Origin: "https://not-this-site.example", "Content-Type": "application/json" },
    data: eventBody(),
  });
  expect(res.status()).toBe(403);
  expect(await res.json()).toEqual({ code: "FORBIDDEN_ORIGIN" });
});
