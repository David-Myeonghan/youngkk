import { describe, expect, it } from "vitest";
import contract from "../../../api/src/flags.contract.json";
import { memoryStore as memory } from "../testing/memoryStore";
import { FLAGS_KEY, flagsUrlFor, loadFlags, parseFlags, refreshFlags } from "./remoteFlags";
const answer = (body: string, status = 200): typeof fetch => (async () => new Response(body, { status })) as typeof fetch;

// 서버가 시험으로 지키는 계약 예시(api/src/flags.contract.json). 계약이 바뀌면 여기도 빨개진다.
const SPLIT = contract.public.split;

describe("parseFlags", () => {
  it("서버 계약의 세 예시를 그대로 읽는다", () => {
    expect(parseFlags(contract.public.all_a)).toEqual({ "funny-wrong": { state: "all_a" }, "share-label": { state: "all_a" }, "result-copy": { state: "all_a" } });
    expect(parseFlags(contract.public.split)).toEqual({ "funny-wrong": { state: "split", experiment: "funny-wrong-1" }, "share-label": { state: "all_a" }, "result-copy": { state: "all_a" } });
    expect(parseFlags(contract.public.all_b)).toEqual({ "funny-wrong": { state: "all_b" }, "share-label": { state: "all_a" }, "result-copy": { state: "all_a" } });
  });

  it("세 상태를 읽고 모르는 칸은 무시한다", () => {
    expect(parseFlags(SPLIT)).toEqual({ "funny-wrong": { state: "split", experiment: "funny-wrong-1" }, "share-label": { state: "all_a" }, "result-copy": { state: "all_a" } });
    expect(parseFlags({ version: 1, flags: { a: { state: "all_a", extra: 1 }, b: { state: "all_b" } }, more: true })).toEqual({ a: { state: "all_a" }, b: { state: "all_b" } });
  });

  it("모르는 상태 · 틀린 실험 이름은 그 flag 만 버린다", () => {
    expect(parseFlags({ version: 1, flags: { a: { state: "half" }, b: { state: "split" }, c: { state: "split", experiment: "x@y" }, d: { state: "all_b" } } })).toEqual({ d: { state: "all_b" } });
  });

  it("version 이 1 이 아니거나 flags 가 객체가 아니면 null", () => {
    for (const body of [null, [], { version: 2, flags: {} }, { version: 1, flags: [] }, { version: 1 }]) expect(parseFlags(body)).toBeNull();
  });
});

describe("refreshFlags", () => {
  it("받은 값을 보관하고 loadFlags 가 그 값을 읽는다", async () => {
    const store = memory();
    expect(await refreshFlags({ fetchFn: answer(JSON.stringify(SPLIT)), url: flagsUrlFor("https://x.test"), store })).toBe("saved");
    expect(loadFlags(store)).toEqual(parseFlags(SPLIT));
  });

  it("실패 · 깨진 JSON · 틀린 모양이면 보관한 값을 그대로 둔다", async () => {
    const saved = JSON.stringify({ "funny-wrong": { state: "all_b" } });
    for (const [fetchFn, result] of [
      [answer("x", 500), "failed"],
      [(async () => { throw new Error("offline"); }) as typeof fetch, "failed"],
      [answer("{nope"), "rejected"],
      [answer(JSON.stringify({ version: 2, flags: {} })), "rejected"],
    ] as const) {
      const store = memory({ [FLAGS_KEY]: saved });
      expect(await refreshFlags({ fetchFn, url: "https://x.test/api/flags", store })).toBe(result);
      expect(loadFlags(store)).toEqual({ "funny-wrong": { state: "all_b" } });
    }
  });

  it("응답이 늦으면 시간 제한에서 끊는다", async () => {
    const never = (() => new Promise<Response>(() => undefined)) as typeof fetch;
    expect(await refreshFlags({ fetchFn: never, url: "https://x.test/api/flags", store: memory(), timeoutMs: 20 })).toBe("failed");
  });
});

describe("loadFlags", () => {
  it("보관한 것이 없거나 깨졌으면 빈 값(모두 A)", () => {
    expect(loadFlags(memory())).toEqual({});
    expect(loadFlags(memory({ [FLAGS_KEY]: "{" }))).toEqual({});
  });
});
