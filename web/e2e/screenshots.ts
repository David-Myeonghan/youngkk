// 이미 빌드된 web/.open-next 를 opennextjs-cloudflare preview 로 띄우고 화면별 PNG 를 web/e2e/__screens__/ 에 남긴다.
// 사용: npm run cf:build -w web && npm run screens -w web
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium, type Browser, type Page, type ViewportSize } from "@playwright/test";
import type { Progress } from "../../quiz-state/progress";
import { startPreview, stubNetwork, words } from "./support";

const outDir = fileURLToPath(new URL("./__screens__/", import.meta.url));
const KEY = "yk.progress.v1";
const NOW = new Date("2026-11-23T10:00:00+09:00");
const PHONE = { width: 390, height: 844 };
const SMALL = { width: 320, height: 568 };
const SETTLE_MS = 700;

const apiCalls: string[] = [];
type ColorScheme = "light" | "dark";
const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const NEW_FIRST = ["god-saeng", ...words.map((w) => w.id).filter((id) => id !== "god-saeng").slice(0, 9)];

function progress(roundId: string, wordIds: string[], answered: number): Progress {
  return {
    roundId,
    wordIds,
    answers: wordIds.slice(0, answered).map((wordId, i) => ({ wordId, choice: 0, correct: i % 3 !== 2 })),
    startedAt: NOW.getTime() - 60_000,
  };
}

interface OpenOptions {
  colorScheme: ColorScheme;
  viewport: ViewportSize;
  failWords?: boolean;
  initScript?: string;
}

async function openPage(browser: Browser, base: string, { colorScheme, viewport, failWords = false, initScript }: OpenOptions) {
  const context = await browser.newContext({
    viewport,
    colorScheme,
    locale: "ko-KR",
    timezoneId: "Asia/Seoul",
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
  });
  const page = await context.newPage();
  if (initScript) await page.addInitScript(initScript);
  await page.clock.setFixedTime(NOW);
  await stubNetwork(context, { failWords, apiCalls });
  await page.goto(base);
  return { context, page };
}

async function withProgress(page: Page, base: string, value: Progress) {
  await page.evaluate(([key, json]) => localStorage.setItem(key, json), [KEY, JSON.stringify(value)]);
  await page.goto(base);
}

async function resume(page: Page) {
  await page.getByRole("button", { name: /이어 풀기/ }).click();
  await sleep(SETTLE_MS);
}

async function shot(page: Page, name: string) {
  await page.screenshot({ path: `${outDir}${name}.png` });
  console.log(`saved ${name}.png`);
}

/** 첫 단어가 새 말인 판의 첫 문제를 연다. 화면에 NEW 표시가 없으면 찍지 않고 멈춘다. */
async function openNewWordQuestion(page: Page, base: string) {
  const value = progress("shot-new", NEW_FIRST, 0);
  await withProgress(page, base, value);
  await resume(page);
  const heading = await page.locator("h1").last().innerText();
  if (!heading.includes("NEW")) throw new Error("첫 문제에 NEW 표시가 없어요");
  return value;
}

async function shootPhone(browser: Browser, base: string, colorScheme: ColorScheme) {
  const s = (name: string) => `${name}-${colorScheme}`;

  {
    const { context, page } = await openPage(browser, base, { colorScheme, viewport: PHONE });
    await page.getByRole("button", { name: "시작" }).waitFor();
    await shot(page, s("home-ready"));

    await withProgress(page, base, progress("resume", NEW_FIRST, 3));
    await page.getByRole("button", { name: /이어 풀기/ }).waitFor();
    await shot(page, s("home-resume"));

    const round = await openNewWordQuestion(page, base);
    await shot(page, s("question-new"));

    await page.locator('[role="group"] button').first().click();
    await sleep(120);
    await shot(page, s("question-tapped"));
    await sleep(SETTLE_MS + 400);
    const firstRight = (await page.getByText("맞았어요").count()) > 0;
    const answerText = (await page.getByText(/^정답: /).innerText()).replace(/^정답: /, "");
    await shot(page, s(firstRight ? "wordcard-correct" : "wordcard-wrong"));

    await withProgress(page, base, round);
    await resume(page);
    const buttons = page.locator('[role="group"] button');
    const texts = await buttons.allInnerTexts();
    const target = texts.findIndex((t) => (firstRight ? t.trim() !== answerText : t.trim() === answerText));
    await buttons.nth(target).click();
    await sleep(SETTLE_MS + 400);
    await shot(page, s(firstRight ? "wordcard-wrong" : "wordcard-correct"));

    await withProgress(page, base, progress("result", NEW_FIRST, 9));
    await resume(page);
    await page.locator('[role="group"] button').first().click();
    await sleep(SETTLE_MS + 400);
    await page.getByRole("button", { name: "결과 보기" }).click();
    await sleep(SETTLE_MS);
    await shot(page, s("result"));

    await page.getByPlaceholder("요즘 들은 말 알려 주기").fill("갑분싸");
    await shot(page, s("result-report-typed"));
    await page.getByRole("button", { name: "보내기" }).click();
    await page.locator("p", { hasText: "고마워요. 살펴볼게요." }).waitFor();
    await shot(page, s("result-report-sent"));
    await context.close();
  }

  {
    const { context, page } = await openPage(browser, base, { colorScheme, viewport: PHONE, failWords: true });
    await page.getByRole("button", { name: "다시" }).waitFor();
    await shot(page, s("home-failed-network"));
    await context.close();
  }
}

const NO_SHARE_COPY_OK = `
  Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
  Object.defineProperty(navigator, "clipboard", { value: { writeText: () => Promise.resolve() }, configurable: true });
`;
const NO_SHARE_NO_COPY = `
  Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
  Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
`;

async function shootShare(browser: Browser, base: string) {
  for (const [name, initScript] of [
    ["result-share-copied-light", NO_SHARE_COPY_OK],
    ["result-share-manual-light", NO_SHARE_NO_COPY],
  ]) {
    const { context, page } = await openPage(browser, base, { colorScheme: "light", viewport: PHONE, initScript });
    await page.getByRole("button", { name: "시작" }).waitFor();
    await withProgress(page, base, progress("result", NEW_FIRST, 9));
    await resume(page);
    await page.locator('[role="group"] button').first().click();
    await sleep(SETTLE_MS + 400);
    await page.getByRole("button", { name: "결과 보기" }).click();
    await sleep(SETTLE_MS);
    await page.getByRole("button", { name: "공유하기" }).click();
    await sleep(300);
    await shot(page, name);
    await context.close();
  }
}

async function shootSmall(browser: Browser, base: string) {
  const { context, page } = await openPage(browser, base, { colorScheme: "light", viewport: SMALL });
  await page.getByRole("button", { name: "시작" }).waitFor();
  await openNewWordQuestion(page, base);
  await shot(page, "question-320-light");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  console.log(`320px horizontal overflow: ${overflow}px`);
  await context.close();
}

await mkdir(outDir, { recursive: true });
const preview = await startPreview();
const base = preview.base;

let browser: Browser | undefined;
try {
  browser = await chromium.launch();
  await shootPhone(browser, base, "light");
  await shootPhone(browser, base, "dark");
  await shootSmall(browser, base);
  await shootShare(browser, base);
  console.log(`api calls intercepted (none left the machine): ${apiCalls.join(", ") || "none"}`);
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await browser?.close();
  preview.stop();
}
