// 배포한 Worker 가 제대로 답하는지 보는 확인 목록.
// 같은 목록을 CI 는 staging Worker 에(smoke/run.ts), Playwright 는 로컬 workerd 미리 보기에(e2e/smoke.spec.ts) 돌린다.
// 실서버에는 올린 뒤 쓰지 않는 확인만(readOnly) 돌린다. 무엇이 쓰는지는 확인마다 writes 로 적는다.
// 주소는 파일로 받으므로 무엇이든 올 수 있다(계정 이름이 든 workers.dev 주소도). 그래서 오류 문구에는 경로만 적고,
// fetch 가 던진 문구에 주소가 섞여 와도 결과에 담기 전에 지운다.
import { WEAK_ETAG } from "../../api/src/etag";
import { isFlagState } from "../../api/src/flag-state";
import { dayOf } from "../../api/src/time";
import type { Word } from "../../registry/word-rules";
import { escapeHtml } from "../../tools/privacy/render";
import { LANDING_MARK } from "../server/landing";

/** 기다리는 확인(게시한 단어가 목록에 보이기까지)이 쓰는 시계. 시험에서는 흐르지 않는 시계로 바꾼다. */
export type Clock = { now(): number; sleep(ms: number): Promise<void> };
export const realClock: Clock = { now: () => Date.now(), sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)) };

/**
 * adminToken 이 있으면 관리 흐름(adminChecks)까지 돈다. readOnly 면 쓰는 확인(writes)은 하나도 돌리지 않는다(실서버).
 * noindex 면 응답마다 X-Robots-Tag: noindex 가 있어야 하고(staging), 아니면 없어야 한다(실서버).
 */
export type SmokeContext = {
  base: string;
  fetch: typeof fetch;
  statsToken?: string;
  adminToken?: string;
  readOnly: boolean;
  noindex: boolean;
  clock: Clock;
};
/**
 * run 이 글을 돌려주면 판정에 쓰지 않는 기록으로 결과에 남긴다(`SMOKE info …`).
 * writes: 사이트에 무언가를 남기는가(또는 그렇게 남긴 것을 읽는가). 사람이 쓰는 실서버에서는 이것이 true 인 확인을 돌리지 않는다.
 */
export type Check = { name: string; writes: boolean; run(ctx: SmokeContext): Promise<void | string> };
export type CheckResult = { name: string; ok: true; info?: string } | { name: string; ok: false; error: string };

/** `/` 가 받아야 하는 캐시 머리말: 브라우저 · 중간 캐시가 배포 뒤 옛 화면을 붙잡지 않게 매번 다시 묻는다. 서버 코드의 상수를 가져오지 않고 따로 적어야 확인이 된다. */
const HTML_CACHE_CONTROL = "public, max-age=0, must-revalidate";
/** 단어 응답도 브라우저 · 중간 캐시가 매번 다시 묻는다(담아 두는 것은 Worker 의 가장자리 캐시뿐이다). ETag 로 304 를 받아 본문을 아낀다. */
const WORDS_CACHE_CONTROL = HTML_CACHE_CONTROL;
/** 요청마다 그리는 페이지(소개 페이지는 ?r= 를 읽는다)에 Next 가 다는 값. 어디에도 담아 두지 않는다. */
const DYNAMIC_PAGE_CACHE_CONTROL = "private, no-cache, no-store, max-age=0, must-revalidate";
/** staging 이 다는 X-Robots-Tag. 서버 코드의 상수를 가져오지 않고 따로 적어야 확인이 된다. */
const NOINDEX_TAG = "noindex, nofollow";
/** 한 요청이 이보다 오래 걸리면 실패로 본다. 멈춘 요청 하나가 CI 를 붙잡지 않게 한다. */
const REQUEST_TIMEOUT_MS = 15_000;
/**
 * 게시한 단어가 /words.ko-KR.json 에 보이기를 기다리는 최대 시간. 가장자리 캐시가 단어 목록을 60초 동안 다시 읽지 않으므로
 * (web/server/edge-cache.ts 의 FRESH_MS) 그보다 넉넉히 기다린다. 쿼리를 붙여도 캐시 열쇠에서 떼므로 캐시를 비켜 갈 수 없다.
 * 몇 초 만에 보였는지를 기록으로 남긴다. 0초면 캐시가 돌지 않은 것이다.
 */
const LISTED_DEADLINE_MS = 75_000;
const LISTED_POLL_MS = 5_000;

class CheckFailed extends Error {}

function fail(message: string): never {
  throw new CheckFailed(message);
}

async function call(ctx: SmokeContext, path: string, init: RequestInit = {}): Promise<Response> {
  // 넘겨주는(redirect) 응답도 그대로 본다. 따라가면 / 가 다른 곳으로 넘어가도 200 으로 보여 확인이 안 된다.
  return ctx.fetch(new URL(path, ctx.base).href, { redirect: "manual", signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS), ...init });
}

function expectStatus(res: Response, label: string, want: number): void {
  if (res.status !== want) fail(`${label}: 상태 ${res.status} (기대 ${want})`);
}

async function get(ctx: SmokeContext, path: string, want: number, headers?: HeadersInit): Promise<Response> {
  const res = await call(ctx, path, { headers });
  expectStatus(res, `GET ${path}`, want);
  return res;
}

/** staging(noindex)이면 X-Robots-Tag 가 NOINDEX_TAG 여야 하고, 실서버면 noindex 가 없어야 한다. */
function expectRobots(ctx: SmokeContext, res: Response, label: string): void {
  const tag = res.headers.get("x-robots-tag");
  const ok = ctx.noindex ? tag === NOINDEX_TAG : tag === null || !/noindex/i.test(tag);
  if (!ok) fail(`${label}: x-robots-tag ${JSON.stringify(tag)} (기대 ${ctx.noindex ? `"${NOINDEX_TAG}"` : "noindex 없음"})`);
}

async function expectCode(res: Response, label: string, code: string): Promise<void> {
  const body = (await res.json().catch(() => null)) as { code?: unknown } | null;
  if (body?.code !== code) fail(`${label}: code ${JSON.stringify(body?.code)} (기대 ${code})`);
}

/** 웹이 보내는 것과 같은 모양(telemetry/send.ts 의 buildBody)의 이벤트 묶음 하나. `app_open` 하나를 `at` 시각으로 담는다. */
export function eventBody(at: number): string {
  return JSON.stringify({
    anonId: `smoke-${crypto.randomUUID()}`,
    locale: "ko-KR",
    host: "browser",
    events: [{ name: "app_open", at }],
  });
}

type StatsDay = { day?: unknown; opened?: unknown };

/** 관리 흐름이 넣고 게시했다가 끝에 내리는 시험 단어. 다른 사이트의 https 출처 둘이라 사람이 넣는 단어 규칙을 지난다. */
export const SMOKE_FIXTURE: Word = {
  id: "smoke-fixture",
  locale: "ko-KR",
  kind: "word",
  word: "스모크확인용말",
  meaning: "배포 확인 목록이 넣었다 내리는 시험 단어",
  examples: ["스모크확인용말 하나 넣어 봐요", "배포 때마다 스모크확인용말이 보여요"],
  funnyWrong: ["연기 나는 말"],
  sources: ["https://example.com/a", "https://example.org/b"],
  addedBy: "human",
  addedAt: "2026-11-29",
  status: "draft",
};
/** 같은 말을 다른 아이디로 넣는다. D1 의 유일 색인이 막아 409 DUPLICATE 가 와야 한다. 들어가지 않으니 지울 것도 없다. */
const DUPLICATE_ID = "smoke-fixture-dup";
const FIXTURE_PAGE = `/w/${SMOKE_FIXTURE.id}`;
/** 단어 페이지가 받아야 하는 제목. 서버 코드에서 가져오지 않고 따로 적어야 확인이 된다. */
const FIXTURE_TITLE = `${SMOKE_FIXTURE.word} 뜻 — 모래`;

function adminInit(ctx: SmokeContext, method: string, body: unknown): RequestInit {
  return {
    method,
    headers: { Authorization: `Bearer ${ctx.adminToken}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}

const putWord = (ctx: SmokeContext, word: Word) => call(ctx, "/api/admin/words", adminInit(ctx, "PUT", { word }));

async function setFixtureStatus(ctx: SmokeContext, status: "active" | "retired"): Promise<void> {
  const res = await call(ctx, "/api/admin/words/status", adminInit(ctx, "POST", { locale: SMOKE_FIXTURE.locale, ids: [SMOKE_FIXTURE.id], status }));
  expectStatus(res, `POST /api/admin/words/status(${status})`, 200);
}

/** 단어 목록에 시험 단어가 있는지. */
async function fixtureListed(ctx: SmokeContext): Promise<boolean> {
  const res = await get(ctx, "/words.ko-KR.json", 200);
  const body = (await res.json().catch(() => null)) as { words?: { id?: unknown }[] } | null;
  if (!Array.isArray(body?.words)) fail("GET /words.ko-KR.json: words 가 목록이 아님");
  return body.words.some((w) => w.id === SMOKE_FIXTURE.id);
}

/** `<meta property="og:…" content="…">` 의 content(HTML 그대로). 없으면 null. */
function ogContent(html: string, property: string): string | null {
  for (const tag of html.match(/<meta\s[^>]*>/g) ?? []) {
    if (!tag.includes(`property="${property}"`)) continue;
    const content = /\scontent="([^"]*)"/.exec(tag);
    if (content !== null) return content[1];
  }
  return null;
}

export const checks: Check[] = [
  {
    name: "health",
    writes: false,
    async run(ctx) {
      const res = await get(ctx, "/api/health", 200);
      const text = await res.text();
      if (text !== "ok") fail(`GET /api/health: 본문 ${JSON.stringify(text.slice(0, 40))} (기대 "ok")`);
    },
  },
  {
    name: "home",
    writes: false,
    async run(ctx) {
      const res = await get(ctx, "/", 200);
      const cacheControl = res.headers.get("cache-control");
      if (cacheControl !== DYNAMIC_PAGE_CACHE_CONTROL) fail(`GET /: cache-control ${JSON.stringify(cacheControl)} (기대 "${DYNAMIC_PAGE_CACHE_CONTROL}")`);
      if (!(await res.text()).includes(LANDING_MARK)) fail(`GET /: 소개 페이지에 「${LANDING_MARK}」가 없음`);
    },
  },
  {
    name: "config",
    writes: false,
    async run(ctx) {
      const res = await get(ctx, "/config.ko-KR.json", 200);
      const text = await res.text();
      let value: unknown;
      try {
        value = JSON.parse(text);
      } catch {
        fail("GET /config.ko-KR.json: JSON 이 아님");
      }
      if (typeof value !== "object" || value === null || Array.isArray(value)) fail("GET /config.ko-KR.json: JSON 객체가 아님");
    },
  },
  {
    name: "flags",
    writes: false,
    async run(ctx) {
      // 앱이 켤 때 읽는 기능 스위치. 표(0004_flags)가 없으면 500 이 난다.
      const res = await get(ctx, "/api/flags", 200);
      const body = (await res.json().catch(() => null)) as { version?: unknown; flags?: unknown } | null;
      if (body?.version !== 1) fail(`GET /api/flags: version ${JSON.stringify(body?.version)} (기대 1)`);
      const flags = body.flags;
      if (typeof flags !== "object" || flags === null || Array.isArray(flags)) fail("GET /api/flags: flags 가 객체가 아님");
      for (const [name, flag] of Object.entries(flags)) {
        const state = (flag as { state?: unknown } | null)?.state;
        if (!isFlagState(state)) fail(`GET /api/flags: ${name} 의 state ${JSON.stringify(state)}`);
      }
    },
  },
  {
    name: "words",
    writes: false,
    async run(ctx) {
      // DB 에서 그리는 라우트다. 같은 이름의 정적 파일이 남아 있으면 그쪽이 먼저 나가 DB 단어가 안 보인다.
      // 정적 파일은 Cloudflare 가 강한 ETag 를 달고, 라우트는 약한 ETag(WEAK_ETAG)를 단다. 그 모양으로 둘을 가린다.
      const res = await get(ctx, "/words.ko-KR.json", 200);
      const cacheControl = res.headers.get("cache-control");
      if (cacheControl !== WORDS_CACHE_CONTROL) fail(`GET /words.ko-KR.json: cache-control ${JSON.stringify(cacheControl)} (기대 "${WORDS_CACHE_CONTROL}")`);
      const etag = res.headers.get("etag");
      if (etag === null || !WEAK_ETAG.test(etag)) fail(`GET /words.ko-KR.json: ETag ${JSON.stringify(etag)} 가 서버가 만드는 약한 ETag 모양이 아님(정적 파일이 라우트를 가렸을 수 있음)`);
      const body = (await res.json().catch(() => null)) as { locale?: unknown; count?: unknown; words?: unknown } | null;
      if (body?.locale !== "ko-KR") fail(`GET /words.ko-KR.json: locale ${JSON.stringify(body?.locale)} (기대 "ko-KR")`);
      if (!Array.isArray(body.words)) fail("GET /words.ko-KR.json: words 가 목록이 아님");
      if (body.count !== body.words.length) fail(`GET /words.ko-KR.json: count ${JSON.stringify(body.count)} ≠ words ${body.words.length}개`);
    },
  },
  {
    name: "privacy",
    writes: false,
    async run(ctx) {
      const res = await get(ctx, "/privacy/", 200);
      if (!/<title>[^<]*개인정보[^<]*<\/title>/.test(await res.text())) fail("GET /privacy/: 제목에 「개인정보」가 없음");
    },
  },
  {
    name: "not-found",
    writes: false,
    async run(ctx) {
      await get(ctx, "/smoke-nothing-here", 404);
    },
  },
  {
    name: "missing-static",
    writes: false,
    async run(ctx) {
      await get(ctx, "/_next/static/smoke-missing.js", 404);
    },
  },
  {
    name: "bad-url",
    writes: false,
    async run(ctx) {
      await expectCode(await get(ctx, "/%ff", 400), "GET /%ff", "BAD_URL");
    },
  },
  {
    name: "api-not-found",
    writes: false,
    async run(ctx) {
      await expectCode(await get(ctx, "/api/nope", 404), "GET /api/nope", "NOT_FOUND");
    },
  },
  {
    name: "events",
    writes: true,
    async run(ctx) {
      // 브라우저는 같은 출처의 POST 에도 Origin 을 단다. 화면에서 보낸 것과 같은 길(출처 검사 통과)을 지나게 붙인다.
      const res = await call(ctx, "/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: new URL(ctx.base).origin },
        body: eventBody(Date.now()),
      });
      expectStatus(res, "POST /api/events", 204);
    },
  },
  {
    name: "stats",
    // 쓰지는 않지만 바로 앞의 events 가 보낸 것을 센다. events 를 건너뛰면 맞을 수 없어 함께 쓰는 확인으로 친다.
    writes: true,
    async run(ctx) {
      // 날짜는 서버와 같은 한국 시간으로 센다. 바로 앞의 events 가 자정 직전에 갔어도 잡히게 1분 전 날부터 본다.
      const now = Date.now();
      const query = `/api/stats?from=${dayOf(now - 60_000)}&to=${dayOf(now)}`;
      await expectCode(await get(ctx, query, 401), "GET /api/stats(토큰 없음)", "UNAUTHORIZED");
      if (ctx.statsToken === undefined) return;
      const res = await get(ctx, query, 200, { Authorization: `Bearer ${ctx.statsToken}` });
      const body = (await res.json().catch(() => null)) as { days?: StatsDay[] } | null;
      const opened = (body?.days ?? []).reduce((sum, day) => sum + (typeof day.opened === "number" ? day.opened : 0), 0);
      if (opened < 1) fail(`GET /api/stats: 오늘 opened ${opened} (기대 1 이상)`);
    },
  },
  {
    name: "word-missing",
    writes: false,
    async run(ctx) {
      await get(ctx, "/w/smoke-missing-word", 404);
    },
  },
  {
    name: "support",
    writes: false,
    async run(ctx) {
      const res = await get(ctx, "/support/", 200);
      if (!/<title>[^<]*지원[^<]*<\/title>/.test(await res.text())) fail("GET /support/: 제목에 「지원」이 없음");
    },
  },
  {
    name: "robots",
    writes: false,
    async run(ctx) {
      // `/` 는 Worker 가(NOINDEX 설정), 설정 JSON 은 Cloudflare 가 정적 파일로(_headers) 준다. 머리말을 정하는 곳이 달라 둘 다 본다.
      for (const path of ["/", "/config.ko-KR.json"]) {
        const res = await get(ctx, path, 200);
        await res.body?.cancel();
        expectRobots(ctx, res, `GET ${path}`);
      }
    },
  },
];

/**
 * 관리 토큰이 있을 때만 도는 흐름. 시험 단어를 넣고 게시해 공개 응답과 단어 페이지에서 보고, 같은 말이 막히는지 본 뒤 내린다.
 * 하나가 실패해도 다음 줄은 돈다(runChecks). 그래서 마지막 내리기는 앞이 실패해도 돈다.
 */
export const adminChecks: Check[] = [
  {
    name: "word-put",
    writes: true,
    async run(ctx) {
      const res = await putWord(ctx, SMOKE_FIXTURE);
      // 지난 실행이 넣어 둔 것이 있으면 내용만 바뀌어 200 이다.
      if (res.status !== 201 && res.status !== 200) fail(`PUT /api/admin/words: 상태 ${res.status} (기대 201 또는 200)`);
    },
  },
  {
    name: "word-publish",
    writes: true,
    async run(ctx) {
      await setFixtureStatus(ctx, "active");
    },
  },
  {
    name: "word-listed",
    writes: true,
    async run(ctx) {
      const start = ctx.clock.now();
      for (;;) {
        if (await fixtureListed(ctx)) return `words-visible-after ${Math.round((ctx.clock.now() - start) / 1000)}s`;
        if (ctx.clock.now() - start >= LISTED_DEADLINE_MS) break;
        await ctx.clock.sleep(LISTED_POLL_MS);
      }
      fail(`GET /words.ko-KR.json: 게시한 ${SMOKE_FIXTURE.id} 가 ${LISTED_DEADLINE_MS / 1000}초 안에 목록에 나오지 않음`);
    },
  },
  {
    name: "word-page",
    writes: true,
    async run(ctx) {
      const first = await get(ctx, FIXTURE_PAGE, 200);
      const html = await first.text();
      if (!html.includes(escapeHtml(SMOKE_FIXTURE.meaning))) fail(`GET ${FIXTURE_PAGE}: 뜻이 페이지에 없음`);
      if (!html.includes(`<title>${escapeHtml(FIXTURE_TITLE)}</title>`)) fail(`GET ${FIXTURE_PAGE}: <title> 이 「${FIXTURE_TITLE}」 가 아님`);
      if (ogContent(html, "og:title") !== escapeHtml(FIXTURE_TITLE)) fail(`GET ${FIXTURE_PAGE}: og:title 이 「${FIXTURE_TITLE}」 가 아님`);
      // 절대 주소는 설정 SITE_ORIGIN 으로 만든다. 그 환경의 SITE_ORIGIN 이 부른 주소(그 환경의 도메인)와 같아야 맞는 주소가 나간다.
      const wantUrl = `${new URL(ctx.base).origin}${FIXTURE_PAGE}`;
      if (ogContent(html, "og:url") !== wantUrl) fail(`GET ${FIXTURE_PAGE}: og:url 이 이 주소의 단어 페이지가 아님`);
      expectRobots(ctx, first, `GET ${FIXTURE_PAGE}(처음)`);
      // 두 번째는 가장자리 캐시에서 올 수 있다. 캐시에서 꺼낸 응답에도 검색 막기 머리말이 붙어야 한다.
      const second = await get(ctx, FIXTURE_PAGE, 200);
      await second.body?.cancel();
      expectRobots(ctx, second, `GET ${FIXTURE_PAGE}(두 번째)`);
      // x-yk-cache 는 판정에 쓰지 않는다. 커스텀 도메인에서 Cache API 가 도는지 재는 값이다.
      return `edge-cache ${first.headers.get("x-yk-cache") ?? "none"}/${second.headers.get("x-yk-cache") ?? "none"}`;
    },
  },
  {
    name: "word-duplicate",
    writes: true,
    async run(ctx) {
      const res = await putWord(ctx, { ...SMOKE_FIXTURE, id: DUPLICATE_ID });
      expectStatus(res, "PUT /api/admin/words(같은 말, 다른 아이디)", 409);
      await expectCode(res, "PUT /api/admin/words(같은 말, 다른 아이디)", "DUPLICATE");
    },
  },
  {
    name: "word-retire",
    writes: true,
    async run(ctx) {
      await setFixtureStatus(ctx, "retired");
    },
  },
];

/** 던진 것을 한 줄로. Node 의 fetch 는 「fetch failed」만 주고 까닭(연결 거부 · DNS 등)은 cause 에 둔다. */
function describeError(error: unknown): string {
  if (error instanceof CheckFailed) return error.message;
  if (!(error instanceof Error)) return String(error);
  const cause = error.cause instanceof Error ? ` (${error.cause.message})` : "";
  return `${error.name}: ${error.message}${cause}`;
}

/** 주소(base · 출처 · 호스트)가 글에 섞여 있으면 지운다. */
function scrub(text: string, base: string): string {
  const secrets = [base.replace(/\/+$/, "")];
  try {
    const url = new URL(base);
    secrets.push(url.origin, url.host, url.hostname);
  } catch {
    // base 가 주소가 아니면 base 글자만 지운다
  }
  return secrets
    .filter((secret) => secret !== "")
    .sort((a, b) => b.length - a.length)
    .reduce((out, secret) => out.split(secret).join("[주소]"), text);
}

/**
 * 목록을 차례로 돌린다. 하나가 실패하거나 던져도 나머지는 계속 돈다. 목록을 주지 않으면 늘 보는 것에, 관리 토큰이 있으면 관리 흐름을 더한다.
 * readOnly 면 준 목록에서도 쓰는 확인을 뺀다. 실서버에 쓰지 않는다는 약속을 부르는 쪽이 아니라 여기서 지킨다.
 */
export async function runChecks(ctx: SmokeContext, list: Check[] = ctx.adminToken === undefined ? checks : [...checks, ...adminChecks]): Promise<CheckResult[]> {
  const results: CheckResult[] = [];
  for (const check of ctx.readOnly ? list.filter((c) => !c.writes) : list) {
    try {
      const info = await check.run(ctx);
      results.push(info === undefined ? { name: check.name, ok: true } : { name: check.name, ok: true, info: scrub(info, ctx.base) });
    } catch (error) {
      results.push({ name: check.name, ok: false, error: scrub(describeError(error), ctx.base) });
    }
  }
  return results;
}
