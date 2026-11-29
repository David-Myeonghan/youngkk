import { afterEach, describe, expect, it, vi } from "vitest";
import { defaultCache } from "./worker-cache";

afterEach(() => vi.unstubAllGlobals());

describe("defaultCache", () => {
  it("Workers 의 caches.default 를 준다", () => {
    const cache = { match: async () => undefined, put: async () => {}, delete: async () => false };
    vi.stubGlobal("caches", { default: cache });
    expect(defaultCache()).toBe(cache);
  });

  it("caches.default 가 없거나 Cache 모양이 아니면 던진다(Workers 밖에서 잘못 부른 것)", () => {
    vi.stubGlobal("caches", undefined);
    expect(() => defaultCache()).toThrow("caches.default");
    vi.stubGlobal("caches", { open: async () => ({}) });
    expect(() => defaultCache()).toThrow("caches.default");
    vi.stubGlobal("caches", { default: { match: async () => undefined } });
    expect(() => defaultCache()).toThrow("caches.default");
  });
});
