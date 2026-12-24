// 웹 루트(/)는 앱 소개만 보인다. 퀴즈는 앱에서만 푼다(2026-12-08).
import { expect, test } from "@playwright/test";

test("루트는 퀴즈 없이 앱 소개 · 스토어 안내 · 처리방침 · 문의 링크", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (request) => requests.push(new URL(request.url()).pathname));
  const response = await page.goto("/");
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1, name: "모래" })).toBeVisible();
  await expect(page.getByText("요즘 말 퀴즈는 앱에서 풀어요.")).toBeVisible();
  await expect(page.getByRole("link", { name: "App Store에서 받기" })).toHaveAttribute("href", "https://apps.apple.com/kr/app/id6842565038");
  await expect(page.locator('meta[name="apple-itunes-app"]')).toHaveAttribute("content", "app-id=6842565038");
  await expect(page.getByRole("link", { name: "개인정보 처리방침" })).toHaveAttribute("href", "/privacy/");
  await expect(page.getByRole("link", { name: "문의" })).toHaveAttribute("href", "/support");
  await expect(page.getByRole("button")).toHaveCount(0);
  await expect(page.locator("#root")).toHaveCount(0);
  await expect(page.getByTestId("landing-friend")).toHaveCount(0);
  // 단어 · 설정을 받거나 사용 기록을 보내지 않는다.
  expect(requests.filter((p) => p.startsWith("/api/") || p.endsWith(".json"))).toEqual([]);
});

test("결과 공유 링크(?r=7)로 오면 친구 점수 한 줄을 더한다", async ({ page }) => {
  await page.goto("/?r=7");
  await expect(page.getByTestId("landing-friend")).toHaveText("친구가 10문제 중 7개 맞혔어요. 나는 몇 개 알까요?");
});

test("실험 묶음(x=)이 붙은 공유 링크로 오면 share_open 한 건만 보내고 204 를 받는다", async ({ page }) => {
  const posted: { body: unknown; status: number }[] = [];
  page.on("requestfinished", (request) => {
    if (new URL(request.url()).pathname !== "/api/events") return;
    void request.response().then((res) => posted.push({ body: request.postDataJSON(), status: res?.status() ?? 0 }));
  });
  await page.goto("/?r=7&x=share-label-1.quiz~result-copy-1.now");
  await expect.poll(() => posted.length).toBe(1);
  expect(posted[0]?.status).toBe(204);
  expect(posted[0]?.body).toMatchObject({
    locale: "ko-KR",
    host: "browser",
    events: [{ name: "share_open", props: { arms: "share-label-1=quiz;result-copy-1=now" } }],
  });
  await page.waitForTimeout(500);
  expect(posted).toHaveLength(1);
});

test("꼴이 틀린 x= 는 아무것도 보내지 않는다", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (request) => requests.push(new URL(request.url()).pathname));
  await page.goto("/?r=7&x=a%3Db");
  await page.waitForTimeout(500);
  expect(requests.filter((p) => p.startsWith("/api/"))).toEqual([]);
});

test("점수 모양이 아닌 r 은 무시한다", async ({ page }) => {
  for (const r of ["11", "abc", "%3Cb%3E1%3C%2Fb%3E"]) {
    const response = await page.goto(`/?r=${r}`);
    expect(response?.status(), r).toBe(200);
    await expect(page.getByTestId("landing-friend"), r).toHaveCount(0);
  }
});
