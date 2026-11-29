// 확인 목록 시험용 가짜 사이트: 배포된 Worker 가 맞게 답할 때의 응답을 흉내 낸다.
// checks.test 는 가짜 fetch 로, run.test 는 로컬 http 서버로 같은 응답을 쓴다.

export type FakeRequest = { method: string; path: string; headers: Headers; body: string };
export type FakeResponse = { status: number; headers?: Record<string, string>; body?: string };
/** 경로(쿼리 포함)별로 맞는 응답을 바꿔 끼운다. 값이 있으면 기본 응답 대신 쓴다. */
export type FakeOverrides = Partial<Record<string, (req: FakeRequest) => FakeResponse>>;

export const FAKE_STATS_TOKEN = "fake-stats-token";

const json = (status: number, value: unknown): FakeResponse => ({
  status,
  headers: { "content-type": "application/json" },
  body: JSON.stringify(value),
});

function defaults(req: FakeRequest, state: { opened: number }): FakeResponse {
  const url = new URL(req.path, "http://fake.invalid");
  const route = `${req.method} ${url.pathname}`;
  if (route === "GET /api/health") return { status: 200, body: "ok" };
  if (route === "GET /")
    return {
      status: 200,
      headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=0, must-revalidate" },
      body: '<!DOCTYPE html><html><body><div id="root"></div></body></html>',
    };
  if (route === "GET /config.ko-KR.json") return json(200, { version: 1 });
  if (route === "GET /words.ko-KR.json")
    return {
      status: 200,
      headers: { "content-type": "application/json", "cache-control": "public, max-age=0, must-revalidate", etag: 'W/"0123456789abcdef"' },
      body: JSON.stringify({ locale: "ko-KR", count: 0, words: [] }),
    };
  if (route === "GET /privacy/")
    return { status: 200, headers: { "content-type": "text/html" }, body: "<title>뭔말이야 개인정보 처리방침</title>" };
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

/** 가짜 사이트 하나. 받은 `app_open` 수를 이 사이트 안에서만 센다(시험끼리 섞이지 않게). */
export function createFakeSite(overrides: FakeOverrides = {}): (req: FakeRequest) => FakeResponse {
  const state = { opened: 0 };
  return (req) => {
    const override = overrides[req.path];
    return override ? override(req) : defaults(req, state);
  };
}
