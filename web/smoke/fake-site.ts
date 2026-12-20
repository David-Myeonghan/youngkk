// 확인 목록 시험용 가짜 사이트: 배포된 Worker 가 맞게 답할 때의 응답을 흉내 낸다.
// checks.test 는 가짜 fetch 로, run.test 는 로컬 http 서버로 같은 응답을 쓴다.
import { escapeHtml } from "../../tools/privacy/render";
import { LANDING_MARK } from "../server/landing";

/** origin 은 확인 목록이 부른 주소의 앞부분이다. 단어 페이지의 og:url 을 그것으로 만든다. */
export type FakeRequest = { method: string; origin: string; path: string; headers: Headers; body: string };
export type FakeResponse = { status: number; headers?: Record<string, string>; body?: string };
/** 경로(쿼리 포함)별로 맞는 응답을 바꿔 끼운다. 값이 있으면 기본 응답 대신 쓴다. */
export type FakeOverrides = Partial<Record<string, (req: FakeRequest) => FakeResponse>>;

export const FAKE_STATS_TOKEN = "fake-stats-token";
export const FAKE_ADMIN_TOKEN = "fake-admin-token";

type FakeWord = { word: string; meaning: string; status: string };
type FakeState = { opened: number; words: Map<string, FakeWord>; pageViews: Map<string, number> };

const json = (status: number, value: unknown): FakeResponse => ({
  status,
  headers: { "content-type": "application/json" },
  body: JSON.stringify(value),
});

/** 관리 API 흉내: 토큰 · 같은 말(DUPLICATE) · 새 단어는 초안 · 상태 바꾸기. */
function admin(req: FakeRequest, route: string, state: FakeState): FakeResponse | null {
  if (!route.startsWith("PUT /api/admin/") && !route.startsWith("POST /api/admin/")) return null;
  if (req.headers.get("authorization") !== `Bearer ${FAKE_ADMIN_TOKEN}`) return json(401, { code: "UNAUTHORIZED" });
  if (route === "PUT /api/admin/words") {
    const { word } = JSON.parse(req.body) as { word: { id: string; word: string; meaning: string } };
    const other = [...state.words].find(([id, w]) => id !== word.id && w.word === word.word);
    if (other !== undefined) return json(409, { code: "DUPLICATE", id: other[0] });
    const existing = state.words.get(word.id);
    state.words.set(word.id, { word: word.word, meaning: word.meaning, status: existing === undefined ? "draft" : existing.status });
    return json(existing === undefined ? 201 : 200, { word });
  }
  if (route === "POST /api/admin/words/status") {
    const { ids, status } = JSON.parse(req.body) as { ids: string[]; status: string };
    for (const id of ids) {
      const w = state.words.get(id);
      if (w !== undefined) w.status = status;
    }
    return json(200, { changed: ids.length, missing: [] });
  }
  return json(404, { code: "NOT_FOUND" });
}

/** 게시된 단어의 페이지. 같은 주소를 두 번째부터는 캐시에서 준 것처럼 x-yk-cache: HIT 를 단다. */
function wordPage(req: FakeRequest, pathname: string, state: FakeState): FakeResponse | null {
  if (req.method !== "GET" || !pathname.startsWith("/w/")) return null;
  const id = pathname.slice(3);
  const w = state.words.get(id);
  if (w === undefined || w.status !== "active") return { status: 404, headers: { "content-type": "text/html" }, body: "<h1>없어요</h1>" };
  const before = state.pageViews.get(id);
  const views = before === undefined ? 1 : before + 1;
  state.pageViews.set(id, views);
  const title = escapeHtml(`${w.word} 뜻 — 모래`);
  return {
    status: 200,
    headers: { "content-type": "text/html; charset=utf-8", "x-yk-cache": views === 1 ? "MISS" : "HIT" },
    body: `<html><head><title>${title}</title><meta property="og:title" content="${title}"/><meta property="og:url" content="${req.origin}/w/${id}"/></head><body><h1>${escapeHtml(w.word)}</h1><p>${escapeHtml(w.meaning)}</p></body></html>`,
  };
}

function defaults(req: FakeRequest, state: FakeState): FakeResponse {
  const url = new URL(req.path, "http://fake.invalid");
  const route = `${req.method} ${url.pathname}`;
  const fromAdmin = admin(req, route, state);
  if (fromAdmin !== null) return fromAdmin;
  const page = wordPage(req, url.pathname, state);
  if (page !== null) return page;
  if (route === "GET /api/health") return { status: 200, body: "ok" };
  if (route === "GET /")
    return {
      status: 200,
      headers: { "content-type": "text/html; charset=utf-8", "cache-control": "private, no-cache, no-store, max-age=0, must-revalidate" },
      body: `<!DOCTYPE html><html><body><main><p>${LANDING_MARK}</p></main></body></html>`,
    };
  if (route === "GET /config.ko-KR.json") return json(200, { version: 1 });
  if (route === "GET /api/flags") return json(200, { version: 1, flags: { "funny-wrong": { state: "all_a" } } });
  if (route === "GET /words.ko-KR.json") {
    const words = [...state.words].filter(([, w]) => w.status === "active").map(([id]) => ({ id }));
    return {
      status: 200,
      headers: { "content-type": "application/json", "cache-control": "public, max-age=0, must-revalidate", etag: 'W/"0123456789abcdef"' },
      body: JSON.stringify({ locale: "ko-KR", count: words.length, words }),
    };
  }
  if (route === "GET /support/")
    return { status: 200, headers: { "content-type": "text/html" }, body: "<title>모래 지원</title><a href=\"mailto:support@mydav.dev\">support@mydav.dev</a>" };
  if (route === "GET /privacy/")
    return { status: 200, headers: { "content-type": "text/html" }, body: "<title>모래 개인정보 처리방침</title>" };
  if (route === "GET /%ff") return json(400, { code: "BAD_URL" });
  if (route === "GET /api/nope") return json(404, { code: "NOT_FOUND" });
  if (route === "POST /api/events") {
    const body = JSON.parse(req.body) as { events?: { name?: string }[] };
    if (body.events?.some((event) => event.name === "app_open")) state.opened += 1;
    return { status: 204 };
  }
  if (route === "GET /api/stats") {
    if (req.headers.get("authorization") !== `Bearer ${FAKE_STATS_TOKEN}`) return json(401, { code: "UNAUTHORIZED" });
    const day = url.searchParams.get("to") ?? "";
    return json(200, { days: [{ day, opened: state.opened, started: 0, completed: 0, shared: 0, returnedNextDay: 0 }] });
  }
  return { status: 404, headers: { "content-type": "text/html" }, body: "<h1>없어요</h1>" };
}

/** noindex 가 true 면 staging 처럼 모든 응답(바꿔 끼운 것도)에 X-Robots-Tag 를 단다. */
export type FakeSiteOptions = { noindex: boolean };

/** 가짜 사이트 하나. 받은 `app_open` 수와 넣은 단어를 이 사이트 안에서만 센다(시험끼리 섞이지 않게). */
export function createFakeSite(overrides: FakeOverrides = {}, options: FakeSiteOptions = { noindex: false }): (req: FakeRequest) => FakeResponse {
  const state: FakeState = { opened: 0, words: new Map(), pageViews: new Map() };
  return (req) => {
    const override = overrides[req.path];
    const res = override ? override(req) : defaults(req, state);
    return options.noindex ? { ...res, headers: { ...res.headers, "x-robots-tag": "noindex, nofollow" } } : res;
  };
}
