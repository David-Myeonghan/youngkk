import { describe, expect, it } from "vitest";
import type { Word } from "../../../quiz-core/types";
import { brokenStore, memoryStore } from "../testing/memoryStore";
import { MIN_ROUND_WORDS, SAVED_WORDS_KEY, acceptable, currentWords } from "./source";

const word = (id: string): Word => ({ id, word: `단어${id}`, meaning: `뜻${id}`, examples: [`예문${id}`], addedAt: "2026-11-01" });
const words = (n: number, prefix = "w"): Word[] => Array.from({ length: n }, (_, i) => word(`${prefix}${i}`));

const bundled = words(5, "b");
const saved = (list: Word[]) => JSON.stringify({ words: list });

describe("acceptable", () => {
  it("모양이 맞고 꾸러미 수 이상이면 단어 목록을 준다", () => {
    const list = words(5);
    expect(acceptable({ locale: "ko-KR", count: 5, words: list }, 5)).toEqual(list);
  });

  it("꾸러미보다 적으면 받지 않는다 (서버가 줄어든 파일을 주면 버린다)", () => {
    expect(acceptable({ words: words(4) }, 5)).toBeNull();
  });

  it(`꾸러미가 작아도 ${MIN_ROUND_WORDS}개 미만이면 받지 않는다 (보기 넷을 못 만든다)`, () => {
    expect(MIN_ROUND_WORDS).toBe(4);
    expect(acceptable({ words: words(3) }, 0)).toBeNull();
    expect(acceptable({ words: words(4) }, 0)).toHaveLength(4);
  });

  it.each([null, "x", [], {}, { words: "x" }])("모양이 틀리면 받지 않는다: %j", (body) => {
    expect(acceptable(body, 0)).toBeNull();
  });

  it("모양이 틀린 단어는 세지 않는다 (틀린 단어로 수를 채우면 빨개진다)", () => {
    expect(acceptable({ words: [...words(4), { id: 1 }] }, 5)).toBeNull();
  });
});

describe("currentWords", () => {
  it("보관한 것이 없으면 꾸러미", () => {
    expect(currentWords(memoryStore(), bundled)).toBe(bundled);
  });

  it("보관한 것이 쓸 만하면 보관한 것", () => {
    const list = words(6);
    expect(currentWords(memoryStore({ [SAVED_WORDS_KEY]: saved(list) }), bundled)).toEqual(list);
  });

  it("JSON 이 아니면 지우고 꾸러미", () => {
    const store = memoryStore({ [SAVED_WORDS_KEY]: "{not json" });
    expect(currentWords(store, bundled)).toBe(bundled);
    expect(store.data.has(SAVED_WORDS_KEY)).toBe(false);
  });

  it("모양이 틀리면 지우고 꾸러미", () => {
    const store = memoryStore({ [SAVED_WORDS_KEY]: JSON.stringify({ nope: true }) });
    expect(currentWords(store, bundled)).toBe(bundled);
    expect(store.data.has(SAVED_WORDS_KEY)).toBe(false);
  });

  it("꾸러미보다 적으면(새 판 앱의 꾸러미가 더 크다) 지우고 꾸러미", () => {
    const store = memoryStore({ [SAVED_WORDS_KEY]: saved(words(4)) });
    expect(currentWords(store, bundled)).toBe(bundled);
    expect(store.data.has(SAVED_WORDS_KEY)).toBe(false);
  });

  it("저장소가 던져도 꾸러미를 준다", () => {
    expect(currentWords(brokenStore, bundled)).toBe(bundled);
  });

  it("지우다 던져도 꾸러미를 준다", () => {
    const store = { ...memoryStore({ [SAVED_WORDS_KEY]: "x" }), remove: brokenStore.remove };
    expect(currentWords(store, bundled)).toBe(bundled);
  });
});
