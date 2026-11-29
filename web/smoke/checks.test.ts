import { describe, expect, it } from "vitest";
import { checks, runChecks, type Check, type CheckResult, type SmokeContext } from "./checks";
import { FAKE_STATS_TOKEN, createFakeSite, type FakeOverrides } from "./fake-site";

// 공개 로그에 나가면 안 되는 주소. 결과 어디에도 이 글자가 있으면 안 된다.
const BASE = "https://yeongkk-staging.someone.workers.dev";

function fakeFetch(overrides: FakeOverrides = {}): typeof fetch {
  const site = createFakeSite(overrides);
  return async (input, init) => {
    const url = new URL(String(input));
    if (url.origin !== BASE) throw new Error(`엉뚱한 곳으로 보냈어요: ${url.origin}`);
    const res = site({
      method: init?.method ?? "GET",
      path: url.pathname + url.search,
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : "",
    });
    return new Response(res.body ?? null, { status: res.status, headers: res.headers });
  };
}

const ctx = (fetchFn: typeof fetch, statsToken?: string): SmokeContext => ({ base: BASE, fetch: fetchFn, statsToken });
const failed = (results: { name: string; ok: boolean }[]) => results.filter((r) => !r.ok).map((r) => r.name);
const only = (name: string): Check[] => checks.filter((c) => c.name === name);
function errorOf(results: CheckResult[], name: string): string {
  const result = results.find((r) => r.name === name);
  if (result === undefined || result.ok) throw new Error(`${name} 줄이 실패하지 않았어요`);
  return result.error;
}

describe("확인 목록", () => {
  it("이름이 겹치지 않고 열한 가지(health · home · config · words · privacy · not-found · missing-static · bad-url · api-not-found · events · stats)를 모두 본다", () => {
    const names = checks.map((c) => c.name);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toEqual(["health", "home", "config", "words", "privacy", "not-found", "missing-static", "bad-url", "api-not-found", "events", "stats"]);
  });

  it("(가) 전부 맞게 답하면 전부 ok — 토큰이 있으면 통계까지 본다", async () => {
    const results = await runChecks(ctx(fakeFetch(), FAKE_STATS_TOKEN));
    expect(results.map((r) => r.name)).toEqual(checks.map((c) => c.name));
    expect(results.filter((r) => !r.ok)).toEqual([]);
  });

  it("토큰이 없으면 통계는 401 만 본다", async () => {
    expect(failed(await runChecks(ctx(fakeFetch())))).toEqual([]);
  });

  it("토큰이 틀리면 통계 줄만 실패한다(토큰을 진짜로 보낸다)", async () => {
    expect(failed(await runChecks(ctx(fakeFetch(), "wrong-token")))).toEqual(["stats"]);
  });

  it("그날 opened 가 0 이면 통계 줄이 실패한다", async () => {
    expect(errorOf(await runChecks(ctx(fakeFetch(), FAKE_STATS_TOKEN), only("stats")), "stats")).toContain("opened");
  });

  it("(나) / 가 s-maxage 를 주면 그 줄만 실패하고, 오류 문구에 주소가 없다", async () => {
    const results = await runChecks(
      ctx(
        fakeFetch({
          "/": () => ({
            status: 200,
            headers: { "content-type": "text/html", "cache-control": "s-maxage=31536000, stale-while-revalidate=2592000" },
            body: '<div id="root"></div>',
          }),
        }),
        FAKE_STATS_TOKEN,
      ),
    );
    expect(failed(results)).toEqual(["home"]);
    expect(errorOf(results, "home")).toContain("s-maxage");
    expect(JSON.stringify(results)).not.toContain("someone");
  });

  it("(다) fetch 가 던지면 그 줄을 실패로 적고 나머지는 계속 돈다 — 던진 문구 속 주소도 지운다", async () => {
    const inner = fakeFetch();
    const throwing: typeof fetch = async (input, init) => {
      if (new URL(String(input)).pathname === "/api/health")
        throw new TypeError(`fetch failed: ${BASE}/api/health`, { cause: new Error("getaddrinfo ENOTFOUND yeongkk-staging.someone.workers.dev") });
      return inner(input, init);
    };
    const results = await runChecks(ctx(throwing, FAKE_STATS_TOKEN));
    expect(results).toHaveLength(checks.length);
    expect(failed(results)).toEqual(["health"]);
    expect(errorOf(results, "health")).toContain("fetch failed");
    expect(errorOf(results, "health")).toContain("ENOTFOUND [주소]");
    expect(JSON.stringify(results)).not.toContain("someone");
  });

  it("상태가 틀리면 경로와 기대값만 적는다", async () => {
    const results = await runChecks(ctx(fakeFetch({ "/%ff": () => ({ status: 500, body: "boom" }) }), FAKE_STATS_TOKEN));
    expect(failed(results)).toEqual(["bad-url"]);
    expect(errorOf(results, "bad-url")).toBe("GET /%ff: 상태 500 (기대 400)");
  });

  describe("단어 응답", () => {
    const words = (over: { status?: number; headers?: Record<string, string>; body?: unknown }) =>
      fakeFetch({
        "/words.ko-KR.json": () => ({
          status: over.status ?? 200,
          headers: { "content-type": "application/json", "cache-control": "public, max-age=0, must-revalidate", etag: 'W/"0123456789abcdef"', ...over.headers },
          body: JSON.stringify(over.body ?? { locale: "ko-KR", count: 1, words: [{ id: "a" }] }),
        }),
      });
    const wordsError = async (fetchFn: typeof fetch) => errorOf(await runChecks(ctx(fetchFn), only("words")), "words");

    it("200 · { locale: ko-KR, count, words } · 캐시 머리말 · ETag 면 통과", async () => {
      expect(failed(await runChecks(ctx(words({})), only("words")))).toEqual([]);
    });
    it("상태가 200 이 아니면 실패", async () => {
      expect(await wordsError(words({ status: 503, body: { code: "UNAVAILABLE" } }))).toContain("상태 503");
    });
    it("로케일이 다르면 실패", async () => {
      expect(await wordsError(words({ body: { locale: "en-US", count: 0, words: [] } }))).toContain("locale");
    });
    it("count 가 words 의 길이와 다르면 실패", async () => {
      expect(await wordsError(words({ body: { locale: "ko-KR", count: 2, words: [{ id: "a" }] } }))).toContain("count");
    });
    it("words 가 목록이 아니면 실패", async () => {
      expect(await wordsError(words({ body: { locale: "ko-KR", count: 0 } }))).toContain("words");
    });
    it("캐시 머리말이 다르면 실패", async () => {
      expect(await wordsError(words({ headers: { "cache-control": "public, max-age=31536000" } }))).toContain("cache-control");
    });
    it("ETag 가 서버가 만드는 약한 모양이 아니면(정적 파일의 강한 ETag) 실패", async () => {
      expect(await wordsError(words({ headers: { etag: '"0123456789abcdef0123456789abcdef"' } }))).toContain("ETag");
    });
    it("ETag 가 없으면 실패", async () => {
      const noEtag: typeof fetch = async (input, init) => {
        const res = await words({})(input, init);
        const headers = new Headers(res.headers);
        headers.delete("etag");
        return new Response(res.body, { status: res.status, headers });
      };
      expect(await wordsError(noEtag)).toContain("ETag");
    });
  });

  it("없는 주소가 화면 HTML(200)로 오면 실패한다", async () => {
    const page = () => ({ status: 200, headers: { "content-type": "text/html" }, body: '<div id="root"></div>' });
    const results = await runChecks(
      ctx(fakeFetch({ "/smoke-nothing-here": page, "/_next/static/smoke-missing.js": page }), FAKE_STATS_TOKEN),
    );
    expect(failed(results)).toEqual(["not-found", "missing-static"]);
  });

  it("이벤트는 웹과 같은 모양(anonId · locale · host · events)으로, 같은 출처의 Origin 을 달고 보낸다", async () => {
    const seen: { origin: string | null; type: string | null; body: unknown }[] = [];
    const inner = fakeFetch();
    const spy: typeof fetch = async (input, init) => {
      if (init?.method === "POST") {
        const headers = new Headers(init.headers);
        seen.push({ origin: headers.get("origin"), type: headers.get("content-type"), body: JSON.parse(String(init.body)) });
      }
      return inner(input, init);
    };
    const [result] = await runChecks(ctx(spy), only("events"));
    expect(result.ok).toBe(true);
    expect(seen).toEqual([
      {
        origin: BASE,
        type: "application/json",
        body: {
          anonId: expect.stringMatching(/^smoke-[A-Za-z0-9_-]{8,58}$/),
          locale: "ko-KR",
          host: "browser",
          events: [{ name: "app_open", at: expect.any(Number) }],
        },
      },
    ]);
  });
});
