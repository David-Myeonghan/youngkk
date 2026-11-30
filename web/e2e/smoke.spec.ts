// 배포 관문의 확인 목록(smoke/checks.ts)을 로컬 workerd 미리 보기에 진짜 fetch 로 돌린다.
// CI 는 같은 목록을 staging Worker 에 돌리므로, 여기서 통과하지 않는 목록은 배포를 막을 뿐이다.
import { expect, test } from "@playwright/test";
import { BASE_URL, E2E_ADMIN_TOKEN, E2E_STATS_TOKEN } from "../playwright.config";
import { adminChecks, checks, eventBody, realClock, runChecks } from "../smoke/checks";

test("배포 확인 목록이 관리 흐름까지 로컬 미리 보기에서 전부 통과한다", async () => {
  // 관리 흐름은 게시한 단어가 단어 목록의 캐시(60초)를 지나 보이기를 75초까지 기다린다.
  test.setTimeout(150_000);
  // 미리 보기는 staging 처럼 NOINDEX 를 켜고 정적 파일에도 noindex 를 단다(playwright.config.ts). 그래서 noindex 를 기대한다.
  const results = await runChecks({
    base: BASE_URL,
    fetch,
    statsToken: E2E_STATS_TOKEN,
    adminToken: E2E_ADMIN_TOKEN,
    readOnly: false,
    noindex: true,
    clock: realClock,
  });
  expect(results.map((r) => r.name)).toEqual([...checks, ...adminChecks].map((c) => c.name));
  expect(results.filter((r) => !r.ok)).toEqual([]);
  // 로컬 workerd 는 Cache API 를 흉내 낸다. 같은 주소를 두 번 부르면 두 번째는 캐시에서 온다(다시 돌린 시험이면 첫 번째도 HIT 일 수 있다).
  const info = results.flatMap((r) => (r.ok && r.info !== undefined ? [r.info] : []));
  expect(info).toContainEqual(expect.stringMatching(/^edge-cache (MISS|HIT)\/HIT$/));
});

test("화면에서 같은 출처로 보낸 이벤트 POST 는 Next 라우트를 지나 204", async ({ page }) => {
  await page.goto("/privacy/");
  const sentOrigins: (string | undefined)[] = [];
  page.on("request", async (request) => {
    if (new URL(request.url()).pathname === "/api/events") sentOrigins.push((await request.allHeaders()).origin);
  });
  const status = await page.evaluate(async (body) => {
    const res = await fetch("/api/events", { method: "POST", headers: { "Content-Type": "application/json" }, body });
    return res.status;
  }, eventBody(Date.now()));
  expect(status).toBe(204);
  // 브라우저가 Origin 을 달았는지까지 본다. 안 달았다면 출처 검사를 지난 것이 아니라 건너뛴 것이다.
  await expect.poll(() => sentOrigins).toEqual([new URL(BASE_URL).origin]);
});

test("다른 출처의 Origin 을 단 이벤트 POST 는 403 FORBIDDEN_ORIGIN", async ({ request }) => {
  const res = await request.post("/api/events", {
    headers: { Origin: "https://not-this-site.example", "Content-Type": "application/json" },
    data: eventBody(Date.now()),
  });
  expect(res.status()).toBe(403);
  expect(await res.json()).toEqual({ code: "FORBIDDEN_ORIGIN" });
});
