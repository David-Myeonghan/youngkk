import { describe, expect, it, vi } from "vitest";
import { sendShareOpen } from "./shareOpen";

const deps = (search: string) => {
  const fetchFn = vi.fn(async () => new Response(null, { status: 204 }));
  return { fetchFn, run: () => sendShareOpen({ search, fetchFn: fetchFn as unknown as typeof fetch, newId: () => "open-12345678", now: () => 1700 }) };
};

describe("sendShareOpen", () => {
  it("x= 가 꼴대로면 share_open 한 건을 /api/events 로 보낸다", () => {
    const { fetchFn, run } = deps("?r=7&x=share-label-1.quiz~result-copy-1.now");
    expect(run()).toBe(true);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/events");
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({
      anonId: "open-12345678",
      locale: "ko-KR",
      host: "browser",
      events: [{ name: "share_open", at: 1700, props: { arms: "share-label-1=quiz;result-copy-1=now" } }],
    });
  });

  it("x= 가 없거나 꼴이 틀리면 보내지 않는다", () => {
    for (const search of ["", "?r=7", "?x=", "?x=share-label-1", "?x=a%3Db", "?x=share-label-1.quiz;r=1"]) {
      const { fetchFn, run } = deps(search);
      expect(run(), search).toBe(false);
      expect(fetchFn).not.toHaveBeenCalled();
    }
  });

  it("보내기가 실패해도 던지지 않는다", async () => {
    const fetchFn = vi.fn(async () => { throw new Error("offline"); });
    expect(sendShareOpen({ search: "?x=e-1.on", fetchFn: fetchFn as unknown as typeof fetch, newId: () => "open-12345678", now: () => 1 })).toBe(true);
    await Promise.resolve();
  });
});
