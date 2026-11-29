import { describe, expect, it } from "vitest";
import { HTML_CACHE_CONTROL, rejectMalformedUrl, revalidateHtml, serveEdge } from "./edge";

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

describe("serveEdge — Worker 가 요청 하나를 받는 길", () => {
  function setup(respond: (req: Request) => Response = () => new Response("<p>", { headers: { "content-type": "text/html" } })) {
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
});
