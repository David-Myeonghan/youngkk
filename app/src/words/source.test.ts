import { describe, expect, it } from "vitest";
import type { Word } from "../../../quiz-core/types";
import { brokenStore, memoryStore } from "../testing/memoryStore";
import { MIN_ROUND_WORDS, SAVED_WORDS_KEY, acceptable, currentWords, wordsUrlFor } from "./source";

const word = (id: string): Word => ({ id, word: `단어${id}`, meaning: `뜻${id}`, examples: [`예문${id}`], addedAt: "2026-11-01" });
const words = (n: number, prefix = "w"): Word[] => Array.from({ length: n }, (_, i) => word(`${prefix}${i}`));

const bundled = words(5, "b");
const file = (list: unknown[]) => ({ locale: "ko-KR", count: list.length, words: list });
const saved = (list: Word[]) => JSON.stringify(file(list));

describe("acceptable", () => {
  it("모양이 맞고 잘리지 않았으면 단어 목록을 준다", () => {
    const list = words(5);
    expect(acceptable(file(list), 5)).toEqual(list);
  });

  it("서버가 단어 하나를 내려도(120 → 119) 받는다", () => {
    expect(acceptable(file(words(119)), 120)).toHaveLength(119);
  });

  it("꾸러미의 절반에 못 미치면(120 → 59) 받지 않는다", () => {
    expect(acceptable(file(words(60)), 120)).toHaveLength(60);
    expect(acceptable(file(words(59)), 120)).toBeNull();
  });

  it("꾸러미가 홀수면 절반은 올림이다 (101 이면 51 부터)", () => {
    expect(acceptable(file(words(51)), 101)).toHaveLength(51);
    expect(acceptable(file(words(50)), 101)).toBeNull();
  });

  it("count 가 words 길이와 다르면(잘린 파일) 받지 않는다", () => {
    expect(acceptable({ count: 120, words: words(119) }, 0)).toBeNull();
    expect(acceptable({ words: words(10) }, 0)).toBeNull();
  });

  it(`꾸러미가 작아도 ${MIN_ROUND_WORDS}개 미만이면 받지 않는다 (보기 넷을 못 만든다)`, () => {
    expect(MIN_ROUND_WORDS).toBe(4);
    expect(acceptable(file(words(3)), 0)).toBeNull();
    expect(acceptable(file(words(4)), 0)).toHaveLength(4);
  });

  it.each([null, "x", [], {}, { words: "x" }, { count: 1, words: "x" }])("모양이 틀리면 받지 않는다: %j", (body) => {
    expect(acceptable(body, 0)).toBeNull();
  });

  it("모양이 틀린 단어는 세지 않는다 (틀린 단어로 수를 채우면 빨개진다)", () => {
    expect(acceptable(file([...words(3), { id: 1 }]), 0)).toBeNull();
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

  it("꾸러미의 절반에 못 미치면(새 판 앱의 꾸러미가 훨씬 크다) 지우고 꾸러미", () => {
    const store = memoryStore({ [SAVED_WORDS_KEY]: saved(words(4)) });
    expect(currentWords(store, words(10, "b"))).toEqual(words(10, "b"));
    expect(store.data.has(SAVED_WORDS_KEY)).toBe(false);
  });

  it("꾸러미보다 조금 적어도 쓸 만하면 보관한 것", () => {
    const list = words(4);
    expect(currentWords(memoryStore({ [SAVED_WORDS_KEY]: saved(list) }), bundled)).toEqual(list);
  });

  it("보관한 것의 count 가 words 길이와 다르면 지우고 꾸러미", () => {
    const store = memoryStore({ [SAVED_WORDS_KEY]: JSON.stringify({ count: 9, words: words(6) }) });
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

describe("wordsUrlFor", () => {
  it("웹 출처의 단어 파일 주소 (꾸러미 스크립트와 앱의 뒤 받기가 같은 곳에서 받는다)", () => {
    expect(wordsUrlFor("https://quiz.example.com")).toBe("https://quiz.example.com/words.ko-KR.json");
  });
});
