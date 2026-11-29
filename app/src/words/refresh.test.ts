import { afterEach, describe, expect, it, vi } from "vitest";
import type { Word } from "../../../quiz-core/types";
import { brokenStore, memoryStore } from "../testing/memoryStore";
import { WORDS_TIMEOUT_MS } from "../../../quiz-state/words";
import { refreshWords } from "./refresh";
import { SAVED_WORDS_KEY, currentWords } from "./source";

const WORDS_URL = "https://quiz.example.com/words.ko-KR.json";
const word = (id: string): Word => ({ id, word: `단어${id}`, meaning: `뜻${id}`, examples: [], addedAt: "2026-11-01" });
const words = (n: number): Word[] => Array.from({ length: n }, (_, i) => word(`w${i}`));

const respond = (body: string, status = 200) => vi.fn<typeof fetch>(async () => new Response(body, { status }));
const json = (n: number) => respond(JSON.stringify({ locale: "ko-KR", count: n, words: words(n) }));

afterEach(() => vi.restoreAllMocks());

describe("refreshWords", () => {
  it("쓸 만하면 저장하고 saved — 다음에 켤 때 currentWords 가 그것을 쓴다", async () => {
    const store = memoryStore();
    const fetchFn = json(6);
    await expect(refreshWords({ fetchFn, url: WORDS_URL, store, bundledCount: 5 })).resolves.toBe("saved");
    expect(fetchFn).toHaveBeenCalledWith(WORDS_URL, expect.objectContaining({ signal: expect.any(AbortSignal) }));
    expect(currentWords(store, words(5))).toEqual(words(6));
  });

  it("받은 것이 꾸러미의 절반에 못 미치면 rejected 이고 저장하지 않는다", async () => {
    const store = memoryStore();
    await expect(refreshWords({ fetchFn: json(59), url: WORDS_URL, store, bundledCount: 120 })).resolves.toBe("rejected");
    expect(store.data.has(SAVED_WORDS_KEY)).toBe(false);
  });

  it("전에 저장한 것은 rejected 일 때 그대로 둔다", async () => {
    const before = JSON.stringify({ words: words(6) });
    const store = memoryStore({ [SAVED_WORDS_KEY]: before });
    await expect(refreshWords({ fetchFn: json(3), url: WORDS_URL, store, bundledCount: 5 })).resolves.toBe("rejected");
    expect(store.data.get(SAVED_WORDS_KEY)).toBe(before);
  });

  it.each(["<html>점검 중</html>", "{}", JSON.stringify({ words: "x" })])("본문이 JSON 이 아니거나 모양이 틀리면 rejected: %s", async (body) => {
    const store = memoryStore();
    await expect(refreshWords({ fetchFn: respond(body), url: WORDS_URL, store, bundledCount: 0 })).resolves.toBe("rejected");
    expect(store.data.size).toBe(0);
  });

  it("잘린 파일(count 와 words 길이가 다름)은 rejected", async () => {
    const store = memoryStore();
    const truncated = respond(JSON.stringify({ locale: "ko-KR", count: 120, words: words(119) }));
    await expect(refreshWords({ fetchFn: truncated, url: WORDS_URL, store, bundledCount: 0 })).resolves.toBe("rejected");
    expect(store.data.size).toBe(0);
  });

  it("저장한 것은 다시 읽어도 잘리지 않은 파일이다 (count 를 같이 적는다)", async () => {
    const store = memoryStore();
    await refreshWords({ fetchFn: json(6), url: WORDS_URL, store, bundledCount: 5 });
    expect(JSON.parse(store.data.get(SAVED_WORDS_KEY) ?? "")).toMatchObject({ count: 6 });
  });

  it("200 이 아니면 failed", async () => {
    const store = memoryStore();
    await expect(refreshWords({ fetchFn: respond("{}", 503), url: WORDS_URL, store, bundledCount: 0 })).resolves.toBe("failed");
    expect(store.data.size).toBe(0);
  });

  it("fetch 가 던져도 failed", async () => {
    const fetchFn = vi.fn<typeof fetch>(async () => {
      throw new TypeError("Network request failed");
    });
    await expect(refreshWords({ fetchFn, url: WORDS_URL, store: memoryStore(), bundledCount: 0 })).resolves.toBe("failed");
  });

  it(`기본 제한은 ${WORDS_TIMEOUT_MS}ms(웹과 같은 8초)이고, 지나면 신호를 무시하는 fetch 라도 failed`, async () => {
    expect(WORDS_TIMEOUT_MS).toBe(8_000);
    const controller = new AbortController();
    const spy = vi.spyOn(AbortSignal, "timeout").mockReturnValue(controller.signal);
    const hung = vi.fn<typeof fetch>(() => new Promise<Response>(() => {}));
    const store = memoryStore();
    const result = refreshWords({ fetchFn: hung, url: WORDS_URL, store, bundledCount: 0 });
    expect(spy).toHaveBeenCalledWith(8_000);
    controller.abort();
    await expect(result).resolves.toBe("failed");
    expect(store.data.size).toBe(0);
  });

  it("본문을 읽다 멈춰도 제한 시간에 failed", async () => {
    const stuck = vi.fn<typeof fetch>(async () => ({ ok: true, status: 200, text: () => new Promise<string>(() => {}) }) as Response);
    await expect(refreshWords({ fetchFn: stuck, url: WORDS_URL, store: memoryStore(), bundledCount: 0, timeoutMs: 20 })).resolves.toBe("failed");
  });

  it("저장하다 던지면 failed", async () => {
    await expect(refreshWords({ fetchFn: json(6), url: WORDS_URL, store: brokenStore, bundledCount: 5 })).resolves.toBe("failed");
  });
});
