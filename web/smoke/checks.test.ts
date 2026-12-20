import { describe, expect, it } from "vitest";
import { SMOKE_FIXTURE, adminChecks, checks, runChecks, type Check, type CheckResult, type Clock, type SmokeContext } from "./checks";
import { FAKE_ADMIN_TOKEN, FAKE_STATS_TOKEN, createFakeSite, type FakeOverrides, type FakeSiteOptions } from "./fake-site";
import { LANDING_MARK } from "../server/landing";

// 공개 로그에 나가면 안 되는 주소(계정 이름이 든 workers.dev). 결과 어디에도 이 글자가 있으면 안 된다.
const BASE = "https://youngkk-staging.someone.workers.dev";

function fakeFetch(overrides: FakeOverrides = {}, options: FakeSiteOptions = { noindex: false }): typeof fetch {
  const site = createFakeSite(overrides, options);
  return async (input, init) => {
    const url = new URL(String(input));
    if (url.origin !== BASE) throw new Error(`엉뚱한 곳으로 보냈어요: ${url.origin}`);
    const res = site({
      method: init?.method ?? "GET",
      origin: url.origin,
      path: url.pathname + url.search,
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : "",
    });
    return new Response(res.body ?? null, { status: res.status, headers: res.headers });
  };
}

/** 기다림이 진짜로 흐르지 않는 시계. sleep 한 만큼 now 가 늘어난다. */
function fakeClock(): Clock & { slept: number[] } {
  let t = 0;
  const slept: number[] = [];
  return { slept, now: () => t, sleep: async (ms) => void (slept.push(ms), (t += ms)) };
}

const ctx = (fetchFn: typeof fetch, statsToken?: string, adminToken?: string): SmokeContext => ({
  base: BASE,
  fetch: fetchFn,
  statsToken,
  adminToken,
  readOnly: false,
  noindex: false,
  clock: fakeClock(),
});
const failed = (results: { name: string; ok: boolean }[]) => results.filter((r) => !r.ok).map((r) => r.name);
const only = (name: string): Check[] => checks.filter((c) => c.name === name);
function errorOf(results: CheckResult[], name: string): string {
  const result = results.find((r) => r.name === name);
  if (result === undefined || result.ok) throw new Error(`${name} 줄이 실패하지 않았어요`);
  return result.error;
}

describe("확인 목록", () => {
  it("이름이 겹치지 않고 늘 보는 열네 가지와 관리 토큰이 있을 때만 보는 여섯 가지가 이 순서다", () => {
    const names = [...checks, ...adminChecks].map((c) => c.name);
    expect(new Set(names).size).toBe(names.length);
    expect(checks.map((c) => c.name)).toEqual([
      "health", "home", "config", "flags", "words", "privacy", "not-found", "missing-static", "bad-url", "api-not-found", "events", "stats",
      "word-missing", "support", "robots",
    ]);
    expect(adminChecks.map((c) => c.name)).toEqual(["word-put", "word-publish", "word-listed", "word-page", "word-duplicate", "word-retire"]);
  });

  it("쓰는 확인은 이벤트 보내기 · 그것을 읽는 통계 · 관리 흐름 전부다", () => {
    expect([...checks, ...adminChecks].filter((c) => c.writes).map((c) => c.name)).toEqual([
      "events", "stats", "word-put", "word-publish", "word-listed", "word-page", "word-duplicate", "word-retire",
    ]);
  });

  it("관리 토큰이 없으면 관리 흐름을 돌리지 않는다(결과에 그 줄이 없다)", async () => {
    const results = await runChecks(ctx(fakeFetch(), FAKE_STATS_TOKEN));
    expect(results.map((r) => r.name)).toEqual(checks.map((c) => c.name));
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
            body: `<p>${LANDING_MARK}</p>`,
          }),
        }),
        FAKE_STATS_TOKEN,
      ),
    );
    expect(failed(results)).toEqual(["home"]);
    expect(errorOf(results, "home")).toContain("s-maxage");
    expect(JSON.stringify(results)).not.toContain("someone");
  });

  it("/ 가 캐시 머리말은 맞아도 옛 퀴즈 화면(id=\"root\")을 주면 그 줄만 실패한다 — 루트는 앱 소개 페이지여야 한다", async () => {
    const results = await runChecks(
      ctx(
        fakeFetch({
          "/": () => ({
            status: 200,
            headers: { "content-type": "text/html", "cache-control": "private, no-cache, no-store, max-age=0, must-revalidate" },
            body: '<div id="root"></div>',
          }),
        }),
        FAKE_STATS_TOKEN,
      ),
    );
    expect(failed(results)).toEqual(["home"]);
    expect(errorOf(results, "home")).toContain(LANDING_MARK);
  });

  it("(다) fetch 가 던지면 그 줄을 실패로 적고 나머지는 계속 돈다 — 던진 문구 속 주소도 지운다", async () => {
    const inner = fakeFetch();
    const throwing: typeof fetch = async (input, init) => {
      if (new URL(String(input)).pathname === "/api/health")
        throw new TypeError(`fetch failed: ${BASE}/api/health`, { cause: new Error("getaddrinfo ENOTFOUND youngkk-staging.someone.workers.dev") });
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

  describe("flag 응답", () => {
    const flags = (status: number, body: unknown) =>
      fakeFetch({ "/api/flags": () => ({ status, headers: { "content-type": "application/json" }, body: JSON.stringify(body) }) });
    const flagsResult = async (fetchFn: typeof fetch) => runChecks(ctx(fetchFn), only("flags"));

    it("200 · version 1 · 세 상태 가운데 하나면 통과", async () => {
      expect(failed(await flagsResult(flags(200, { version: 1, flags: { a: { state: "split", experiment: "a-1" }, b: { state: "all_b" } } })))).toEqual([]);
    });
    it("표가 없어 500 이면 실패", async () => {
      const results = await flagsResult(flags(500, { code: "INTERNAL_ERROR" }));
      expect(failed(results)).toEqual(["flags"]);
      expect(errorOf(results, "flags")).toContain("상태 500");
    });
    it("version 이 1 이 아니면 실패", async () => {
      expect(errorOf(await flagsResult(flags(200, { version: 2, flags: {} })), "flags")).toContain("version");
    });
    it("flags 가 객체가 아니면 실패", async () => {
      expect(errorOf(await flagsResult(flags(200, { version: 1, flags: [] })), "flags")).toContain("flags 가 객체가 아님");
    });
    it("모르는 상태가 있으면 실패", async () => {
      expect(errorOf(await flagsResult(flags(200, { version: 1, flags: { a: { state: "half" } } })), "flags")).toContain("a 의 state");
    });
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

describe("읽기만(실서버 확인)", () => {
  /** 보낸 요청의 메서드를 전부 적는 fetch. */
  function recording(options: FakeSiteOptions = { noindex: false }) {
    const methods: string[] = [];
    const inner = fakeFetch({}, options);
    const spy: typeof fetch = async (input, init) => {
      methods.push(init?.method ?? "GET");
      return inner(input, init);
    };
    return { methods, spy };
  }
  const readOnly = (fetchFn: typeof fetch): SmokeContext => ({ ...ctx(fetchFn, FAKE_STATS_TOKEN, FAKE_ADMIN_TOKEN), readOnly: true });

  it("토큰을 다 줘도 쓰는 확인은 돌리지 않고 나머지 열두 가지를 돈다", async () => {
    const { spy } = recording();
    const results = await runChecks(readOnly(spy));
    expect(results.map((r) => r.name)).toEqual([
      "health", "home", "config", "flags", "words", "privacy", "not-found", "missing-static", "bad-url", "api-not-found", "word-missing", "support", "robots",
    ]);
    expect(failed(results)).toEqual([]);
  });

  it("목록 전체(관리 흐름까지)를 줘도 GET · HEAD 말고는 한 번도 보내지 않는다", async () => {
    const { methods, spy } = recording();
    await runChecks(readOnly(spy), [...checks, ...adminChecks]);
    expect(methods.length).toBeGreaterThan(0);
    expect(methods.filter((m) => m !== "GET" && m !== "HEAD")).toEqual([]);
  });

  it("읽기만이 아니면 같은 목록이 POST · PUT 을 보낸다(위 시험이 빈 걸음이 아니다)", async () => {
    const { methods, spy } = recording();
    await runChecks({ ...readOnly(spy), readOnly: false }, [...checks, ...adminChecks]);
    expect(new Set(methods.filter((m) => m !== "GET"))).toEqual(new Set(["POST", "PUT"]));
  });
});

describe("검색 막기(X-Robots-Tag)", () => {
  const noindex = (fetchFn: typeof fetch, adminToken?: string): SmokeContext => ({ ...ctx(fetchFn, undefined, adminToken), noindex: true });
  const withTag = { noindex: true };
  /** 한 경로만 머리말 없이 답하는 staging. */
  const missingOn = (path: string): typeof fetch => {
    const plain = fakeFetch();
    const tagged = fakeFetch({}, withTag);
    return async (input, init) => (new URL(String(input)).pathname === path ? plain(input, init) : tagged(input, init));
  };

  it("staging(noindex): / 와 정적 파일(/config.ko-KR.json)에 noindex 가 있으면 통과", async () => {
    expect(failed(await runChecks(noindex(fakeFetch({}, withTag)), only("robots")))).toEqual([]);
  });

  it.each(["/", "/config.ko-KR.json"])("staging(noindex): %s 에 noindex 가 없으면 실패", async (path) => {
    expect(errorOf(await runChecks(noindex(missingOn(path)), only("robots")), "robots")).toContain(`GET ${path}: x-robots-tag`);
  });

  it("실서버: / 나 정적 파일에 noindex 가 있으면 실패, 없으면 통과", async () => {
    expect(failed(await runChecks(ctx(fakeFetch()), only("robots")))).toEqual([]);
    expect(errorOf(await runChecks(ctx(fakeFetch({}, withTag)), only("robots")), "robots")).toContain("GET /: x-robots-tag");
    expect(errorOf(await runChecks(ctx(missingOn("/")), only("robots")), "robots")).toContain("GET /config.ko-KR.json: x-robots-tag");
  });

  it("staging(noindex): 단어 페이지는 처음(MISS)과 캐시에서 꺼낸 것(HIT) 모두에 noindex 가 있어야 한다", async () => {
    expect(failed(await runChecks(noindex(fakeFetch({}, withTag), FAKE_ADMIN_TOKEN), adminChecks))).toEqual([]);
    /** 단어 페이지의 n 번째 응답에서만 머리말이 빠진 Worker. */
    const withoutOnPageCall = (n: number): typeof fetch => {
      let pageCalls = 0;
      const tagged = fakeFetch({}, withTag);
      return async (input, init) => {
        const res = await tagged(input, init);
        if (!new URL(String(input)).pathname.startsWith("/w/") || ++pageCalls !== n) return res;
        const headers = new Headers(res.headers);
        headers.delete("x-robots-tag");
        return new Response(res.body, { status: res.status, headers });
      };
    };
    const pageError = async (n: number) => errorOf(await runChecks(noindex(withoutOnPageCall(n), FAKE_ADMIN_TOKEN), adminChecks), "word-page");
    expect(await pageError(1)).toContain("(처음): x-robots-tag null");
    expect(await pageError(2)).toContain("(두 번째): x-robots-tag null");
  });
});

describe("관리 흐름(관리 토큰이 있을 때)", () => {
  const all = [...checks, ...adminChecks].map((c) => c.name);

  it("시험 단어를 넣고 · 게시하고 · 목록과 페이지에서 보고 · 같은 말을 막고 · 내린다. 캐시 값과 보이기까지 걸린 시간을 적는다", async () => {
    const seen: string[] = [];
    const inner = fakeFetch();
    const spy: typeof fetch = async (input, init) => {
      seen.push(`${init?.method ?? "GET"} ${new URL(String(input)).pathname}`);
      return inner(input, init);
    };
    const results = await runChecks(ctx(spy, FAKE_STATS_TOKEN, FAKE_ADMIN_TOKEN));
    expect(results.map((r) => r.name)).toEqual(all);
    expect(results.filter((r) => !r.ok)).toEqual([]);
    const info = results.flatMap((r) => (r.ok && r.info !== undefined ? [r.info] : []));
    expect(info).toEqual(["words-visible-after 0s", "edge-cache MISS/HIT"]);
    // 마지막에 내린다. 단어가 staging 에 게시된 채로 남지 않는다.
    expect(seen.at(-1)).toBe("POST /api/admin/words/status");
  });

  it("시험 단어는 서버의 단어 규칙을 지난다", async () => {
    const { checkWord, parseWord } = await import("../../registry/word-rules");
    const parsed = parseWord(SMOKE_FIXTURE);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(checkWord(parsed.word, [])).toEqual([]);
  });

  it("관리 토큰이 틀리면 넣기부터 실패하지만, 내리기 줄도 돌고(실패로) 나머지 확인은 계속 돈다", async () => {
    const results = await runChecks(ctx(fakeFetch(), FAKE_STATS_TOKEN, "wrong"));
    expect(results.map((r) => r.name)).toEqual(all);
    expect(failed(results)).toEqual(["word-put", "word-publish", "word-listed", "word-page", "word-duplicate", "word-retire"]);
    expect(errorOf(results, "word-put")).toContain("상태 401");
  });

  it("게시한 단어가 목록에 끝내 안 나오면 75초를 기다린 뒤 실패한다", async () => {
    const empty = () => ({
      status: 200,
      headers: { "content-type": "application/json", "cache-control": "public, max-age=0, must-revalidate", etag: 'W/"0123456789abcdef"' },
      body: JSON.stringify({ locale: "ko-KR", count: 0, words: [] }),
    });
    const c = ctx(fakeFetch({ "/words.ko-KR.json": empty }), undefined, FAKE_ADMIN_TOKEN);
    const results = await runChecks(c, adminChecks);
    expect(errorOf(results, "word-listed")).toContain("75초");
    const slept = (c.clock as ReturnType<typeof fakeClock>).slept.reduce((a, b) => a + b, 0);
    expect(slept).toBeGreaterThanOrEqual(75_000);
    expect(slept).toBeLessThan(80_000);
  });

  it("단어 페이지에 뜻이 없거나 og:title · og:url 이 틀리면 실패한다", async () => {
    const page = (body: string) => () => ({ status: 200, headers: { "content-type": "text/html" }, body });
    const title = `${SMOKE_FIXTURE.word} 뜻 — 모래`;
    const ok = `<title>${title}</title><meta property="og:title" content="${title}"/><meta property="og:url" content="${BASE}/w/${SMOKE_FIXTURE.id}"/><p>${SMOKE_FIXTURE.meaning}</p>`;
    const run = async (body: string) =>
      runChecks(ctx(fakeFetch({ [`/w/${SMOKE_FIXTURE.id}`]: page(body) }), undefined, FAKE_ADMIN_TOKEN), adminChecks);
    expect(failed(await run(ok))).toEqual([]);
    expect(errorOf(await run(ok.replace(SMOKE_FIXTURE.meaning, "")), "word-page")).toContain("뜻");
    expect(errorOf(await run(ok.replace('property="og:title"', 'property="og:x"')), "word-page")).toContain("og:title");
    expect(errorOf(await run(ok.replace(`<title>${title}</title>`, "<title>모래</title>")), "word-page")).toContain("<title>");
    expect(errorOf(await run(ok.replace(`${BASE}/w/`, "https://evil.example/w/")), "word-page")).toContain("og:url");
  });

  it("같은 말을 다른 아이디로 넣었는데 409 DUPLICATE 가 아니면 실패한다", async () => {
    const results = await runChecks(
      ctx(fakeFetch({}), undefined, FAKE_ADMIN_TOKEN),
      adminChecks.filter((c) => c.name !== "word-put"),
    );
    // 원래 단어를 넣지 않았으니 같은 말이 없어 201 이 온다.
    expect(errorOf(results, "word-duplicate")).toContain("상태 201");
  });

  it("없는 단어 페이지가 404 가 아니거나 지원 페이지가 없으면 실패한다", async () => {
    const results = await runChecks(
      ctx(fakeFetch({ "/w/smoke-missing-word": () => ({ status: 200, body: "<p>" }), "/support/": () => ({ status: 404 }) })),
      checks.filter((c) => c.name === "word-missing" || c.name === "support"),
    );
    expect(failed(results)).toEqual(["word-missing", "support"]);
  });
});
