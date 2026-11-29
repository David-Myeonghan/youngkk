// 배포한 Worker 가 제대로 답하는지 보는 확인 목록.
// 같은 목록을 CI 는 staging Worker 에(smoke/run.ts), Playwright 는 로컬 workerd 미리 보기에(e2e/smoke.spec.ts) 돌린다.
// staging 주소에는 계정의 workers.dev 하위 도메인이 들어 있어 공개 로그에 나가면 안 된다. 그래서 오류 문구에는 경로만 적고,
// fetch 가 던진 문구에 주소가 섞여 와도 결과에 담기 전에 지운다.
import { WEAK_ETAG } from "../../api/src/etag";
import { dayOf } from "../../api/src/time";

export type SmokeContext = { base: string; fetch: typeof fetch; statsToken?: string };
export type Check = { name: string; run(ctx: SmokeContext): Promise<void> };
export type CheckResult = { name: string; ok: true } | { name: string; ok: false; error: string };

/** `/` 가 받아야 하는 캐시 머리말: 브라우저 · 중간 캐시가 배포 뒤 옛 화면을 붙잡지 않게 매번 다시 묻는다. 서버 코드의 상수를 가져오지 않고 따로 적어야 확인이 된다. */
const HTML_CACHE_CONTROL = "public, max-age=0, must-revalidate";
/** 단어 응답도 매번 다시 묻는다(게시하면 바로 보이게). ETag 로 304 를 받아 본문을 아낀다. */
const WORDS_CACHE_CONTROL = HTML_CACHE_CONTROL;
/** 한 요청이 이보다 오래 걸리면 실패로 본다. 멈춘 요청 하나가 CI 를 붙잡지 않게 한다. */
const REQUEST_TIMEOUT_MS = 15_000;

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

export const checks: Check[] = [
  {
    name: "health",
    async run(ctx) {
      const res = await get(ctx, "/api/health", 200);
      const text = await res.text();
      if (text !== "ok") fail(`GET /api/health: 본문 ${JSON.stringify(text.slice(0, 40))} (기대 "ok")`);
    },
  },
  {
    name: "home",
    async run(ctx) {
      const res = await get(ctx, "/", 200);
      const cacheControl = res.headers.get("cache-control");
      if (cacheControl !== HTML_CACHE_CONTROL) fail(`GET /: cache-control ${JSON.stringify(cacheControl)} (기대 "${HTML_CACHE_CONTROL}")`);
      if (!(await res.text()).includes('id="root"')) fail('GET /: 화면 HTML 에 id="root" 가 없음');
    },
  },
  {
    name: "config",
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
    name: "words",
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
    async run(ctx) {
      const res = await get(ctx, "/privacy/", 200);
      if (!/<title>[^<]*개인정보[^<]*<\/title>/.test(await res.text())) fail("GET /privacy/: 제목에 「개인정보」가 없음");
    },
  },
  {
    name: "not-found",
    async run(ctx) {
      await get(ctx, "/smoke-nothing-here", 404);
    },
  },
  {
    name: "missing-static",
    async run(ctx) {
      await get(ctx, "/_next/static/smoke-missing.js", 404);
    },
  },
  {
    name: "bad-url",
    async run(ctx) {
      await expectCode(await get(ctx, "/%ff", 400), "GET /%ff", "BAD_URL");
    },
  },
  {
    name: "api-not-found",
    async run(ctx) {
      await expectCode(await get(ctx, "/api/nope", 404), "GET /api/nope", "NOT_FOUND");
    },
  },
  {
    name: "events",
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

/** 목록을 차례로 돌린다. 하나가 실패하거나 던져도 나머지는 계속 돈다. */
export async function runChecks(ctx: SmokeContext, list: Check[] = checks): Promise<CheckResult[]> {
  const results: CheckResult[] = [];
  for (const check of list) {
    try {
      await check.run(ctx);
      results.push({ name: check.name, ok: true });
    } catch (error) {
      results.push({ name: check.name, ok: false, error: scrub(describeError(error), ctx.base) });
    }
  }
  return results;
}
