// Worker 가장자리 동작: 캐시 머리말, 없는 주소의 404, 깨진 주소의 400, /api 연결.
import { request as httpRequest } from "node:http";
import { expect, test } from "@playwright/test";
import { stubNetwork } from "./support";

/** Playwright · fetch 는 `%ff` 같은 주소를 고쳐 보낸다. 받은 그대로 보내려고 node:http 로 직접 부른다. */
function rawGet(base: string, path: string): Promise<{ status: number; body: string }> {
  const url = new URL(base);
  return new Promise((resolve, reject) => {
    const req = httpRequest({ host: url.hostname, port: url.port, path, method: "GET" }, (res) => {
      let body = "";
      res.setEncoding("utf8");
      res.on("data", (chunk: string) => (body += chunk));
      res.on("end", () => resolve({ status: res.statusCode ?? 0, body }));
    });
    req.on("error", reject);
    req.end();
  });
}

test("/ 는 배포 뒤 바로 새로 받도록 매번 다시 묻는 캐시 머리말로 온다", async ({ request }) => {
  const res = await request.get("/");
  expect(res.status()).toBe(200);
  expect(res.headers()["cache-control"]).toBe("public, max-age=0, must-revalidate");
});

test("모르는 주소는 앱이 아니라 404 페이지로 답한다", async ({ page }) => {
  const response = await page.goto("/nothing-here");
  expect(response?.status()).toBe(404);
  await expect(page.locator("#root")).toHaveCount(0);
  const back = page.getByRole("link", { name: "← 뭔말이야로 돌아가기" });
  await expect(back).toBeVisible();
  await expect(back).toHaveAttribute("href", "/");
});

test("없는 정적 파일은 화면 HTML 이 아니라 404", async ({ request }) => {
  for (const path of ["/_next/static/missing.js", "/missing.png"]) {
    const res = await request.get(path);
    expect(res.status(), path).toBe(404);
    expect(await res.text(), path).not.toContain('id="root"');
  }
});

test("퍼센트 인코딩이 깨진 주소는 400 BAD_URL", async ({ baseURL }) => {
  const res = await rawGet(baseURL ?? "", "/%ff");
  expect(res.status).toBe(400);
  expect(JSON.parse(res.body)).toEqual({ code: "BAD_URL" });
});

test("/api 는 서버 처리 코드로 간다", async ({ request }) => {
  const health = await request.get("/api/health");
  expect(health.status()).toBe(200);
  expect(await health.text()).toBe("ok");
  const nope = await request.get("/api/nope");
  expect(nope.status()).toBe(404);
  expect(await nope.json()).toEqual({ code: "NOT_FOUND" });
});

test("화면이 부르는 /_next/static/ 파일은 오래 캐시한다", async ({ context, page }) => {
  await stubNetwork(context);
  const cacheControls: string[] = [];
  page.on("response", (response) => {
    if (new URL(response.url()).pathname.startsWith("/_next/static/")) cacheControls.push(response.headers()["cache-control"] ?? "");
  });
  await page.goto("/");
  await expect(page.getByRole("button", { name: "시작" })).toBeVisible();
  expect(cacheControls.length).toBeGreaterThan(0);
  expect(cacheControls.some((value) => value.includes("immutable"))).toBe(true);
});
