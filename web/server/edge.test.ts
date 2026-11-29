import { describe, expect, it } from "vitest";
import { HTML_CACHE_CONTROL, rejectMalformedUrl, revalidateHtml, serveEdge, withNoindex } from "./edge";
import { NOINDEX_ROBOTS_TAG } from "./noindex";

describe("rejectMalformedUrl", () => {
  it("깨진 경로는 400 BAD_URL", async () => {
    const res = rejectMalformedUrl(new Request("https://x.test/%ff"));
    expect(res?.status).toBe(400);
    expect(await res?.json()).toEqual({ code: "BAD_URL" });
  });

  it("멀쩡한 경로와 한글 경로는 null", () => {
    expect(rejectMalformedUrl(new Request("https://x.test/w/gatsaeng?r=1"))).toBeNull();
    expect(rejectMalformedUrl(new Request("https://x.test/%EA%B0%93"))).toBeNull();
  });
});

describe("revalidateHtml", () => {
  it("미리 만든 HTML 의 s-maxage 를 지운다", () => {
    const res = revalidateHtml(
      new Response("<p>", {
        headers: {
          "content-type": "text/html; charset=utf-8",
          "cache-control": "s-maxage=31536000, stale-while-revalidate=2592000",
          etag: '"a"',
        },
      }),
    );
    expect(res.headers.get("cache-control")).toBe(HTML_CACHE_CONTROL);
    expect(res.headers.get("etag")).toBe('"a"');
  });

  it("HTML 이 아니거나 s-maxage 가 없으면 그대로 돌려준다", () => {
    const json = new Response("{}", { headers: { "content-type": "application/json", "cache-control": "s-maxage=10" } });
    expect(revalidateHtml(json)).toBe(json);
    const dynamic = new Response("<p>", { headers: { "content-type": "text/html", "cache-control": "private, no-store" } });
    expect(revalidateHtml(dynamic)).toBe(dynamic);
  });
});

describe("withNoindex", () => {
  const page = () => new Response("<p>", { status: 404, statusText: "Not Found", headers: { "content-type": "text/html", etag: '"a"' } });

  it("NOINDEX 가 \"1\" 이면 X-Robots-Tag 를 달고, 상태 · 본문 · 다른 머리말은 그대로 둔다", async () => {
    const res = withNoindex(page(), "1");
    expect(res.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    expect(res.status).toBe(404);
    expect(res.statusText).toBe("Not Found");
    expect(res.headers.get("content-type")).toBe("text/html");
    expect(res.headers.get("etag")).toBe('"a"');
    expect(await res.text()).toBe("<p>");
  });

  it("머리말을 바꿀 수 없는 응답(fetch · 캐시가 준 것)에도 단다", () => {
    const frozen = Response.redirect("https://x.test/", 302);
    expect(withNoindex(frozen, "1").headers.get("x-robots-tag")).toBe(NOINDEX_ROBOTS_TAG);
  });

  it.each([undefined, "", "0", "true"])("NOINDEX 가 %j 이면 받은 응답을 그대로 돌려준다", (flag) => {
    const res = page();
    expect(withNoindex(res, flag)).toBe(res);
    expect(res.headers.has("x-robots-tag")).toBe(false);
  });
});

describe("serveEdge — Worker 가 요청 하나를 받는 길", () => {
  function setup(
    respond: (req: Request) => Response = () => new Response("<p>", { headers: { "content-type": "text/html" } }),
    noindex: string | undefined = undefined,
  ) {
    const store = new Map<string, Response>();
    const seen: Request[] = [];
    const pending: Promise<unknown>[] = [];
    const deps = {
      cache: {
        match: async (key: RequestInfo | URL) => store.get(String(key))?.clone(),
        put: async (key: RequestInfo | URL, res: Response) => void store.set(String(key), res),
        delete: async (key: RequestInfo | URL) => store.delete(String(key)),
      },
      now: () => 0,
      noindex,
      waitUntil: (p: Promise<unknown>) => void pending.push(p),
      next: async (req: Request) => {
        seen.push(req);
        return respond(req);
      },
    };
    const send = async (url: string, init?: RequestInit) => {
      const res = await serveEdge(new Request(url, init), deps);
      await Promise.all(pending.splice(0));
      return res;
    };
    return { send, seen };
  }

  it("깨진 주소는 Next 를 부르지 않고 400", async () => {
    const { send, seen } = setup();
    expect((await send("https://x.test/%ff")).status).toBe(400);
    expect(seen).toEqual([]);
  });

  it("단어 페이지는 캐시를 거친다 — 둘째 요청은 Next 를 부르지 않는 HIT", async () => {
    const { send, seen } = setup();
    expect((await send("https://x.test/w/gatsaeng?r=1")).headers.get("x-yk-cache")).toBe("MISS");
    expect((await send("https://x.test/w/gatsaeng")).headers.get("x-yk-cache")).toBe("HIT");
    expect(seen).toHaveLength(1);
    // Next 는 쿼리와 조건부 머리말을 뗀 요청을 받는다(담을 200 을 받게).
    expect(seen[0].url).toBe("https://x.test/w/gatsaeng");
  });

  it("캐시하지 않는 경로는 매번 Next 로 가고 x-yk-cache 가 없다", async () => {
    const { send, seen } = setup(() => new Response("ok"));
    for (let i = 0; i < 2; i++) expect((await send("https://x.test/api/health")).headers.has("x-yk-cache")).toBe(false);
    expect(seen).toHaveLength(2);
  });

  it("Next 가 받는 요청의 x-forwarded-proto 는 실제 주소의 것이고, 밖에서 단 x-forwarded-host 는 지운다", async () => {
    const { send, seen } = setup();
    await send("http://localhost:4173/api/health", { headers: { "X-Forwarded-Host": "evil.example", "X-Forwarded-Proto": "https" } });
    await send("https://x.test/w/gatsaeng", { headers: { "X-Forwarded-Host": "evil.example" } });
    expect(seen.map((r) => [r.headers.get("x-forwarded-proto"), r.headers.get("x-forwarded-host")])).toEqual([
      ["http", null],
      ["https", null],
    ]);
  });

  it("POST 의 본문은 그대로 Next 에 간다", async () => {
    const { send, seen } = setup(() => new Response(null, { status: 204 }));
    await send("https://x.test/api/events", { method: "POST", body: '{"a":1}', headers: { "content-type": "application/json" } });
    expect(await seen[0].text()).toBe('{"a":1}');
  });

  it("미리 만든 HTML 의 s-maxage 고치기는 캐시를 거친 뒤에도 그대로 한다", async () => {
    const { send } = setup(
      () => new Response("<p>", { headers: { "content-type": "text/html", "cache-control": "s-maxage=31536000" } }),
    );
    expect((await send("https://x.test/")).headers.get("cache-control")).toBe(HTML_CACHE_CONTROL);
  });

  it("NOINDEX 가 \"1\" 이면 깨진 주소의 400 · 캐시를 거친 MISS 와 HIT · 캐시하지 않는 응답 모두 X-Robots-Tag 를 단다", async () => {
    const { send } = setup(undefined, "1");
    const responses = [
      await send("https://x.test/%ff"),
      await send("https://x.test/w/gatsaeng"),
      await send("https://x.test/w/gatsaeng"),
      await send("https://x.test/api/health"),
    ];
    expect(responses.map((r) => [r.status, r.headers.get("x-yk-cache"), r.headers.get("x-robots-tag")])).toEqual([
      [400, null, NOINDEX_ROBOTS_TAG],
      [200, "MISS", NOINDEX_ROBOTS_TAG],
      [200, "HIT", NOINDEX_ROBOTS_TAG],
      [200, null, NOINDEX_ROBOTS_TAG],
    ]);
  });

  it("NOINDEX 가 없으면 어느 응답에도 X-Robots-Tag 가 없다", async () => {
    const { send } = setup();
    for (const url of ["https://x.test/%ff", "https://x.test/w/gatsaeng", "https://x.test/w/gatsaeng", "https://x.test/"])
      expect((await send(url)).headers.has("x-robots-tag")).toBe(false);
  });
});
