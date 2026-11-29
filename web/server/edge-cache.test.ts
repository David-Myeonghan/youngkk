import { describe, expect, it, vi } from "vitest";
import { FRESH_MS, STALE_MS, isCacheable, loadRequestFor, withEdgeCache, type EdgeCache } from "./edge-cache";

const PAGE = "https://x.test/w/gatsaeng";
const PAGE_CACHE_CONTROL = "private, no-cache, no-store, max-age=0, must-revalidate";

/** 주소(쿼리 포함)로 응답을 담는 가짜 Cache. Cloudflare 처럼 담을 때 본문을 읽어 두고 꺼낼 때마다 새 응답을 준다. */
function fakeCache() {
  const store = new Map<string, { status: number; headers: [string, string][]; body: ArrayBuffer }>();
  const keyOf = (request: RequestInfo | URL) => (request instanceof Request ? request.url : String(request));
  const cache = {
    match: vi.fn(async (request: RequestInfo | URL) => {
      const hit = store.get(keyOf(request));
      return hit === undefined ? undefined : new Response(hit.body, { status: hit.status, headers: hit.headers });
    }),
    put: vi.fn(async (request: RequestInfo | URL, response: Response) => {
      store.set(keyOf(request), { status: response.status, headers: [...response.headers], body: await response.arrayBuffer() });
    }),
    delete: vi.fn(async (request: RequestInfo | URL) => store.delete(keyOf(request))),
  } satisfies EdgeCache;
  return { cache, store };
}

function harness(load: () => Promise<Response>) {
  const { cache, store } = fakeCache();
  let clock = 1_000_000;
  const pending: Promise<unknown>[] = [];
  const loadSpy = vi.fn(load);
  const deps = { cache, now: () => clock, waitUntil: (p: Promise<unknown>) => void pending.push(p), load: loadSpy };
  return {
    cache,
    store,
    load: loadSpy,
    advance: (ms: number) => (clock += ms),
    /** 요청 하나를 보내고 뒤에 미룬 일(캐시에 담기)까지 끝낸다. */
    get: async (url = PAGE, init?: RequestInit) => {
      const res = await withEdgeCache(new Request(url, init), deps);
      await Promise.all(pending.splice(0));
      return res;
    },
  };
}

const page = (body = "<p>갓생</p>", init: ResponseInit = {}) => async () =>
  new Response(body, {
    status: 200,
    ...init,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": PAGE_CACHE_CONTROL, etag: 'W/"abc"', ...init.headers },
  });

describe("isCacheable", () => {
  it("GET /words.ko-KR.json 과 GET /w/<아이디 모양> 만", () => {
    expect(isCacheable(new Request("https://x.test/words.ko-KR.json"))).toBe(true);
    expect(isCacheable(new Request(PAGE))).toBe(true);
    expect(isCacheable(new Request(`${PAGE}?r=3`))).toBe(true);
  });

  it("끝 슬래시가 붙은 주소도 캐시한다(Next 가 같은 화면을 그리므로 캐시를 비켜 가는 길이 되지 않게)", () => {
    expect(isCacheable(new Request(`${PAGE}/`))).toBe(true);
    expect(isCacheable(new Request("https://x.test/words.ko-KR.json/"))).toBe(true);
    expect(isCacheable(new Request(`${PAGE}//`))).toBe(false);
  });

  it("POST · HEAD · /api/* · 다른 파일 · 아이디 모양이 아닌 /w/ 는 아니다", () => {
    expect(isCacheable(new Request(PAGE, { method: "POST" }))).toBe(false);
    expect(isCacheable(new Request(PAGE, { method: "HEAD" }))).toBe(false);
    expect(isCacheable(new Request("https://x.test/api/health"))).toBe(false);
    expect(isCacheable(new Request("https://x.test/config.ko-KR.json"))).toBe(false);
    expect(isCacheable(new Request("https://x.test/"))).toBe(false);
    expect(isCacheable(new Request("https://x.test/w/BAD_ID"))).toBe(false);
    expect(isCacheable(new Request("https://x.test/w/gatsaeng/extra"))).toBe(false);
    expect(isCacheable(new Request("https://x.test/w/"))).toBe(false);
  });

  it("Next 의 화면 조각(RSC) 요청은 같은 주소라도 HTML 이 아니라서 아니다", () => {
    expect(isCacheable(new Request(PAGE, { headers: { RSC: "1" } }))).toBe(false);
  });
});

describe("withEdgeCache", () => {
  it("첫 요청은 MISS 이고 load 를 한 번 부른다", async () => {
    const h = harness(page());
    const res = await h.get();
    expect(res.status).toBe(200);
    expect(res.headers.get("x-yk-cache")).toBe("MISS");
    expect(await res.text()).toBe("<p>갓생</p>");
    expect(h.load).toHaveBeenCalledTimes(1);
    expect(h.store.size).toBe(1);
  });

  it("60초 안의 둘째 요청은 HIT 이고 load 를 부르지 않는다", async () => {
    const h = harness(page());
    await h.get();
    h.advance(FRESH_MS - 1);
    const res = await h.get();
    expect(res.headers.get("x-yk-cache")).toBe("HIT");
    expect(await res.text()).toBe("<p>갓생</p>");
    expect(h.load).toHaveBeenCalledTimes(1);
  });

  it("60초가 지나면 load 를 다시 부르고 새 것을 담는다", async () => {
    let n = 0;
    const h = harness(async () => page(`<p>${++n}</p>`)());
    await h.get();
    h.advance(FRESH_MS);
    const res = await h.get();
    expect(res.headers.get("x-yk-cache")).toBe("MISS");
    expect(await res.text()).toBe("<p>2</p>");
    expect(h.load).toHaveBeenCalledTimes(2);
    expect(await (await h.get()).text()).toBe("<p>2</p>");
  });

  it("끝 슬래시는 열쇠에서 뗀다 — /w/<id>/ 와 /w/<id> 는 한 장을 같이 쓴다", async () => {
    const h = harness(page());
    await h.get(`${PAGE}/`);
    const res = await h.get(PAGE);
    expect(res.headers.get("x-yk-cache")).toBe("HIT");
    expect((await h.get(`${PAGE}/?r=1`)).headers.get("x-yk-cache")).toBe("HIT");
    expect(h.load).toHaveBeenCalledTimes(1);
    expect([...h.store.keys()]).toEqual([PAGE]);
  });

  it("쿼리는 열쇠에 넣지 않는다 — ?r= 로 캐시를 비켜 가거나 불릴 수 없다", async () => {
    const h = harness(page());
    await h.get(`${PAGE}?r=1`);
    const res = await h.get(`${PAGE}?r=2&x=${"y".repeat(50)}`);
    expect(res.headers.get("x-yk-cache")).toBe("HIT");
    expect(h.load).toHaveBeenCalledTimes(1);
    expect([...h.store.keys()]).toEqual([PAGE]);
  });

  // 단어 응답은 DB 가 죽으면 503, 단어 페이지는 Next 가 500 을 준다. 둘 다 묵은 것으로 받는다.
  it.each([500, 503])("load 가 %i 이고 하루 안에 담은 것이 있으면 그것을 200 STALE 로 준다", async (status) => {
    let down = false;
    const h = harness(async () => (down ? new Response('{"code":"UNAVAILABLE"}', { status }) : page()()));
    await h.get();
    down = true;
    h.advance(STALE_MS - 1);
    const res = await h.get();
    expect(res.status).toBe(200);
    expect(res.headers.get("x-yk-cache")).toBe("STALE");
    expect(await res.text()).toBe("<p>갓생</p>");
  });

  it("load 가 던져도 담은 것이 있으면 STALE, 없으면 그대로 던진다", async () => {
    let down = false;
    const h = harness(async () => {
      if (down) throw new Error("D1 down");
      return page()();
    });
    down = true;
    await expect(h.get()).rejects.toThrow("D1 down");
    down = false;
    await h.get();
    down = true;
    h.advance(FRESH_MS);
    expect((await h.get()).headers.get("x-yk-cache")).toBe("STALE");
  });

  it("담은 것이 하루를 넘었으면 503 을 그대로 준다(묵은 것을 주지 않는다)", async () => {
    let down = false;
    const h = harness(async () => (down ? new Response('{"code":"UNAVAILABLE"}', { status: 503, headers: { "cache-control": "no-store" } }) : page()()));
    await h.get();
    down = true;
    h.advance(STALE_MS);
    const res = await h.get();
    expect(res.status).toBe(503);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toEqual({ code: "UNAVAILABLE" });
  });

  it("404 는 담지 않고, 전에 담아 둔 것은 지운다(내린 단어가 DB 가 죽었을 때 되살아나지 않게)", async () => {
    let gone = false;
    const h = harness(async () => (gone ? new Response("없어요", { status: 404 }) : page()()));
    await h.get();
    gone = true;
    h.advance(FRESH_MS);
    const res = await h.get();
    expect(res.status).toBe(404);
    expect(h.store.size).toBe(0);
    expect(h.cache.put).toHaveBeenCalledTimes(1);
  });

  it("Set-Cookie 가 달린 응답은 담지 않는다", async () => {
    const h = harness(page("<p>갓생</p>", { headers: { "set-cookie": "a=1" } }));
    await h.get();
    expect(h.store.size).toBe(0);
    expect(h.cache.put).not.toHaveBeenCalled();
  });

  it("담을 때는 s-maxage 하루와 담은 시각을 적고, 돌려줄 때는 원래 Cache-Control 로 되돌리고 담은 시각을 뺀다", async () => {
    const h = harness(page());
    const miss = await h.get();
    const [stored] = [...h.store.values()];
    const storedHeaders = new Headers(stored.headers);
    expect(storedHeaders.get("cache-control")).toBe(`s-maxage=${STALE_MS / 1000}`);
    expect(storedHeaders.get("x-yk-stored-at")).toBe("1000000");

    h.advance(1);
    const hit = await h.get();
    for (const res of [miss, hit]) {
      expect(res.headers.get("cache-control")).toBe(PAGE_CACHE_CONTROL);
      expect(res.headers.get("etag")).toBe('W/"abc"');
      expect([...res.headers.keys()].filter((k) => k.startsWith("x-yk-") && k !== "x-yk-cache")).toEqual([]);
    }
  });

  it("원래 Cache-Control 이 없던 응답은 돌려줄 때도 없다", async () => {
    const h = harness(async () => new Response("{}", { headers: { "content-type": "application/json" } }));
    await h.get("https://x.test/words.ko-KR.json");
    const hit = await h.get("https://x.test/words.ko-KR.json");
    expect(hit.headers.get("x-yk-cache")).toBe("HIT");
    expect(hit.headers.has("cache-control")).toBe(false);
  });

  it("If-None-Match 가 맞으면 HIT · MISS 모두 본문 없는 304", async () => {
    const h = harness(page());
    const miss = await h.get(PAGE, { headers: { "If-None-Match": 'W/"abc"' } });
    expect(miss.status).toBe(304);
    expect(miss.headers.get("x-yk-cache")).toBe("MISS");
    expect(await miss.text()).toBe("");
    const hit = await h.get(PAGE, { headers: { "If-None-Match": 'W/"zzz", W/"abc"' } });
    expect(hit.status).toBe(304);
    expect(hit.headers.get("etag")).toBe('W/"abc"');
    expect(hit.headers.get("cache-control")).toBe(PAGE_CACHE_CONTROL);
    const other = await h.get(PAGE, { headers: { "If-None-Match": 'W/"zzz"' } });
    expect(other.status).toBe(200);
    expect(await other.text()).toBe("<p>갓생</p>");
  });

  it("cache.put 이 던지거나(바로 · 나중에) cache.match 가 던져도 응답은 나간다", async () => {
    const h = harness(page());
    h.cache.put.mockImplementationOnce(() => {
      throw new TypeError("Cannot cache response to non-GET request");
    });
    expect((await h.get()).status).toBe(200);
    h.cache.put.mockImplementationOnce(async () => {
      throw new TypeError("Vary: *");
    });
    expect((await h.get()).status).toBe(200);
    h.cache.match.mockImplementationOnce(async () => {
      throw new Error("cache down");
    });
    const res = await h.get();
    expect(res.status).toBe(200);
    expect(res.headers.get("x-yk-cache")).toBe("MISS");
  });
});

describe("loadRequestFor", () => {
  it("쿼리와 조건부 머리말을 떼어 늘 담을 수 있는 200 을 받게 한다", () => {
    const req = loadRequestFor(
      new Request(`${PAGE}?r=1`, { headers: { "If-None-Match": 'W/"abc"', "If-Modified-Since": "x", Accept: "text/html" } }),
    );
    expect(req.url).toBe(PAGE);
    expect(loadRequestFor(new Request(`${PAGE}/?r=1`)).url).toBe(PAGE);
    expect(req.method).toBe("GET");
    expect(req.headers.has("if-none-match")).toBe(false);
    expect(req.headers.has("if-modified-since")).toBe(false);
    expect(req.headers.get("accept")).toBe("text/html");
  });
});
