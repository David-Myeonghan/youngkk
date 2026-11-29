import { describe, expect, it } from "vitest";
import { HTML_CACHE_CONTROL, rejectMalformedUrl, revalidateHtml } from "./edge";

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
