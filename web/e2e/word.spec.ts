// 단어 페이지(/w/<id>)와 지원 페이지(/support/)를 로컬 미리 보기의 진짜 응답으로 본다. 단어는 관리 API 로 넣는다.
// 로컬 D1 은 실행 사이에 남고 지우는 API 가 없어, 실행마다 새 아이디 · 새 말을 쓴다.
import { expect, request as playwrightRequest, test, type APIRequestContext } from "@playwright/test";
import type { Word } from "../../registry/word-rules";
import { sampleWord } from "../../registry/testkit";
import { SUPPORT_CONTACT } from "../../tools/support/contact";
import { BASE_URL, E2E_ADMIN_TOKEN } from "../playwright.config";

const tag = Date.now().toString(36);
const auth = { Authorization: `Bearer ${E2E_ADMIN_TOKEN}` };

const wordOf = (id: string, word: string, over: Partial<Word> = {}): Word =>
  sampleWord({
    id,
    word,
    meaning: "계획대로 부지런히 사는 하루",
    examples: [`${word} 하나`, `둘 ${word}`, `셋째도 ${word}`],
    origin: "God + 인생",
    sources: ["https://www.youtube.com/watch?v=dQw4w9WgXcQ", "https://www.instagram.com/p/XYZ/"],
    ...over,
  });

const published = wordOf(`e2e-page-${tag}`, `페이지말${tag}`, { variants: [`페이지말렁${tag}`, `페이지말하다${tag}`] });
const draft = wordOf(`e2e-draft-${tag}`, `초안말${tag}`);
const retired = wordOf(`e2e-retired-${tag}`, `내린말${tag}`);
// 단어 규칙(제어 글자 금지 · 60자 이하)을 지나면서 본문(<script>, <img onerror>)과 속성(" 로 content="…" 닫기) 둘 다 깨 보려는 글.
const HOSTILE_MEANING = `<script>alert(1)</script>"><img src=x onerror=alert(2)>`;
const hostile = wordOf(`e2e-hostile-${tag}`, `<b>"태그말${tag}</b>`, { meaning: HOSTILE_MEANING });

const pageUrl = (word: Word) => `${BASE_URL}/w/${word.id}`;
const titleOf = (word: Word) => `${word.word} 뜻 — 모래`;

async function seed(api: APIRequestContext) {
  for (const word of [published, draft, retired, hostile]) {
    expect((await api.put("/api/admin/words", { headers: auth, data: { word } })).status()).toBe(201);
  }
  const setStatus = async (ids: string[], status: string) =>
    expect((await api.post("/api/admin/words/status", { headers: auth, data: { locale: "ko-KR", ids, status } })).status()).toBe(200);
  await setStatus([published.id, retired.id, hostile.id], "active");
  // 한 번도 열지 않은 채 내린다(열었으면 캐시가 1분 동안 옛 페이지를 줄 수 있다. 그 1분은 받아들인 동작이다).
  await setStatus([retired.id], "retired");
}

test.beforeAll(async () => {
  const api = await playwrightRequest.newContext({ baseURL: BASE_URL });
  await seed(api);
  await api.dispose();
});

test("게시한 단어는 200 이고 단어 · 뜻 · 예문 전부 · 유래 · 출처 · 메타 태그가 있다", async ({ page, request }) => {
  const response = await page.goto(`/w/${published.id}`);
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(published.word);
  await expect(page.getByText(published.meaning)).toBeVisible();
  for (const example of published.examples) await expect(page.getByText(example, { exact: true })).toBeVisible();
  await expect(page.getByText("God + 인생")).toBeVisible();
  for (const label of ["뜻", "이렇게도 써요", "예문", "유래", "출처"]) await expect(page.getByRole("heading", { level: 2, name: label })).toBeVisible();
  await expect(page.getByRole("region", { name: "이렇게도 써요" })).toContainText(`페이지말렁${tag} · 페이지말하다${tag}`);

  const sources = page.getByRole("region", { name: "출처" }).getByRole("link");
  await expect(sources).toHaveText(["www.youtube.com", "www.instagram.com"]);
  for (const [i, source] of published.sources.entries()) {
    await expect(sources.nth(i)).toHaveAttribute("href", source);
    await expect(sources.nth(i)).toHaveAttribute("target", "_blank");
    await expect(sources.nth(i)).toHaveAttribute("rel", "noopener noreferrer nofollow");
  }

  await expect(page).toHaveTitle(titleOf(published));
  const meta = (selector: string) => page.locator(selector).getAttribute("content");
  expect(await meta('meta[name="description"]')).toBe(published.meaning);
  expect(await meta('meta[property="og:title"]')).toBe(titleOf(published));
  expect(await meta('meta[property="og:description"]')).toBe(published.meaning);
  expect(await meta('meta[property="og:url"]')).toBe(pageUrl(published));
  expect(await meta('meta[property="og:type"]')).toBe("article");
  expect(await meta('meta[name="apple-itunes-app"]')).toBe("app-id=6842565038");
  // 카카오톡 · 인스타 안 브라우저는 스마트 앱 배너를 띄우지 않아서 글 링크도 둔다
  await expect(page.getByTestId("store-line").getByRole("link", { name: "App Store에서 받기" })).toHaveAttribute("href", "https://apps.apple.com/kr/app/id6842565038");
  expect(await page.locator('link[rel="canonical"]').getAttribute("href")).toBe(pageUrl(published));

  // 퀴즈로 가는 길이 없다(앱 안 웹뷰에서 웹 퀴즈로 새지 않게).
  expect(await page.locator("a").evaluateAll((links) => links.map((a) => (a as HTMLAnchorElement).href))).not.toContainEqual(`${BASE_URL}/`);

  // 메타 태그는 스크립트를 돌리지 않는 미리 보기도 읽게 <head> 안에 처음부터 있다.
  const res = await request.get(`/w/${published.id}`);
  const html = await res.text();
  expect(html.indexOf('property="og:title"')).toBeGreaterThan(-1);
  expect(html.indexOf('property="og:title"')).toBeLessThan(html.indexOf("</head>"));

  // 끝 슬래시를 붙인 주소도 같은 캐시 한 장에서 나온다(Next 는 /w/<id>/ 에도 같은 화면을 그린다).
  expect(res.headers()["x-yk-cache"]).toMatch(/^(MISS|HIT)$/);
  const slash = await request.get(`/w/${published.id}/`);
  expect(slash.status()).toBe(200);
  expect(slash.headers()["x-yk-cache"]).toBe("HIT");
  expect(await slash.text()).toBe(html);
});

test("단어 페이지 HTML 은 User-Agent 에 따라 달라지지 않는다(가장자리 캐시가 한 장을 모두에게 준다)", async ({ request }) => {
  // 캐시 열쇠는 주소라 호스트를 달리하면 따로 그린다. 하나는 브라우저로, 하나는 링크 미리 보기 봇으로 받는다.
  const browser = await request.get(`${BASE_URL}/w/${published.id}`, {
    headers: { "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148" },
  });
  const bot = await request.get(`${BASE_URL.replace("localhost", "127.0.0.1")}/w/${published.id}`, {
    headers: { "User-Agent": "facebookexternalhit/1.1" },
  });
  expect(browser.status()).toBe(200);
  expect(bot.status()).toBe(200);
  expect(await bot.text()).toBe(await browser.text());
});

test("초안 · 내린 단어 · 없는 아이디 · 아이디 모양이 아닌 주소는 404 이고, 퀴즈로 가는 링크 없이 앱 받기 링크만 있다", async ({ page }) => {
  for (const path of [`/w/${draft.id}`, `/w/${retired.id}`, `/w/e2e-nope-${tag}`, "/w/Not_An_Id"]) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("찾는 말이 없어요");
    await expect(page.locator('a[href="/"]')).toHaveCount(0);
    await expect(page.getByRole("link", { name: "App Store에서 받기" }), path).toHaveAttribute("href", "https://apps.apple.com/kr/app/id6842565038");
  }
});

test("뜻 · 단어에 든 <script> · 따옴표 · <img onerror> 는 글자로만 보이고 본문과 메타 태그 어디서도 실행되지 않는다", async ({ page, request }) => {
  const dialogs: string[] = [];
  page.on("dialog", async (dialog) => {
    dialogs.push(dialog.message());
    await dialog.dismiss();
  });
  expect((await page.goto(`/w/${hostile.id}`))?.status()).toBe(200);
  await page.waitForLoadState("networkidle");

  await expect(page.getByRole("heading", { level: 1 })).toHaveText(hostile.word);
  // 변형이 없는 단어는 「이렇게도 써요」 칸이 없다.
  await expect(page.getByRole("heading", { level: 2, name: "이렇게도 써요" })).toHaveCount(0);
  await expect(page.locator("h1 b")).toHaveCount(0);
  await expect(page.getByText(HOSTILE_MEANING, { exact: true })).toBeVisible();
  await expect(page.locator('img[src="x"]')).toHaveCount(0);
  await expect(page).toHaveTitle(titleOf(hostile));
  expect(await page.locator('meta[name="description"]').getAttribute("content")).toBe(HOSTILE_MEANING);
  expect(await page.locator('meta[property="og:description"]').getAttribute("content")).toBe(HOSTILE_MEANING);
  expect(await page.locator('meta[property="og:title"]').getAttribute("content")).toBe(titleOf(hostile));
  expect(dialogs).toEqual([]);

  // 보내온 HTML 자체에 날것의 태그가 없다(본문 · 속성 · Next 가 심는 데이터 스크립트 모두).
  const html = await (await request.get(`/w/${hostile.id}`)).text();
  expect(html).not.toContain("<script>alert(1)");
  expect(html).not.toContain("<img src=x");
  expect(html).not.toContain('content="<script>');
  expect(html).not.toContain(`<b>"태그말`);
});

test.describe("공유와 사용 기록", () => {
  test.use({ permissions: ["clipboard-read", "clipboard-write"] });

  test("공유 버튼은 공유창이 없으면 「단어: 뜻 주소」를 복사하고 「복사했어요」를 보인다", async ({ context, page }) => {
    await context.addInitScript(`Object.defineProperty(navigator, "share", { value: undefined, configurable: true });`);
    await page.goto(`/w/${published.id}`);
    await page.getByRole("button", { name: "공유하기" }).click();
    await expect(page.getByRole("status")).toHaveText("복사했어요");
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`${published.word}: ${published.meaning} ${pageUrl(published)}`);
  });

  test("페이지를 열고 공유를 누르는 동안 /api/events 요청은 한 건도 없다", async ({ context, page }) => {
    await context.addInitScript(`Object.defineProperty(navigator, "share", { value: undefined, configurable: true });`);
    const apiRequests: string[] = [];
    // sendBeacon 은 page.on("request") 에 안 잡힐 수 있어 직접 센다.
    await context.addInitScript(`{
      const beacon = navigator.sendBeacon.bind(navigator);
      window.__beacons = [];
      navigator.sendBeacon = (url, data) => { window.__beacons.push(String(url)); return beacon(url, data); };
    }`);
    page.on("request", (req) => {
      const path = new URL(req.url()).pathname;
      if (path.startsWith("/api/")) apiRequests.push(path);
    });
    await page.goto(`/w/${published.id}`);
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "공유하기" }).click();
    await expect(page.getByRole("status")).toHaveText("복사했어요");
    // 화면을 숨기면 사용 기록 코드는 남은 것을 보낸다. 그 순간까지 본다.
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await page.waitForTimeout(1_500);
    expect(apiRequests).toEqual([]);
    expect(await page.evaluate(() => (window as unknown as { __beacons: string[] }).__beacons)).toEqual([]);
  });
});

test("/support/ 는 200 이고 문의 주소를 글과 메일 링크로, 처리방침 링크를 보인다. 단어 제안 칸은 없다", async ({ page }) => {
  const response = await page.goto("/support/");
  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle("모래 지원");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("모래 지원");
  await expect(page.getByText(SUPPORT_CONTACT, { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "메일 쓰기" })).toHaveAttribute("href", `mailto:${SUPPORT_CONTACT}`);
  await expect(page.getByRole("link", { name: "개인정보 처리방침" })).toHaveAttribute("href", "/privacy/");
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(["모래는", "문의", "개인정보"]);
});
