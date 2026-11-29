import { describe, expect, it } from "vitest";
import type { Word } from "../../../quiz-core/types";
import { brokenStore, memoryStore } from "../testing/memoryStore";
import {
  HISTORY_KEY,
  loadHistory,
  recordAnswer,
  recordRoundDone,
  summary,
  toggleFavorite,
  wrongWordIds,
  type History,
} from "./history";

const EMPTY: History = { rounds: 0, words: {} };
const word = (id: string): Word => ({ id, word: id, meaning: id, examples: [], addedAt: "2026-11-01" });

describe("loadHistory", () => {
  it("없으면 빈 기록", () => {
    expect(loadHistory(memoryStore())).toEqual(EMPTY);
    expect(HISTORY_KEY).toBe("yk.history.v1");
  });

  it.each(["{not json", "null", "[]", JSON.stringify({ rounds: "3", words: {} }), JSON.stringify({ rounds: -1, words: {} }), JSON.stringify({ rounds: 1.5, words: {} }), JSON.stringify({ rounds: 1, words: [] })])(
    "깨졌으면 빈 기록: %s",
    (text) => {
      expect(loadHistory(memoryStore({ [HISTORY_KEY]: text }))).toEqual(EMPTY);
    },
  );

  it("모양이 틀린 단어 기록만 버리고 나머지는 둔다", () => {
    const ok = { last: "wrong", at: 5, favorite: true };
    const text = JSON.stringify({ rounds: 2, words: { a: ok, b: { last: "maybe", at: 1, favorite: false }, c: { last: "correct", at: "x", favorite: false }, d: null } });
    expect(loadHistory(memoryStore({ [HISTORY_KEY]: text }))).toEqual({ rounds: 2, words: { a: ok } });
  });

  it("저장소가 던지면 빈 기록", () => {
    expect(loadHistory(brokenStore)).toEqual(EMPTY);
  });
});

describe("recordAnswer", () => {
  it("결과와 시각을 적고 저장한다", () => {
    const store = memoryStore();
    const history = recordAnswer(store, "a", false, 100);
    expect(history.words.a).toEqual({ last: "wrong", at: 100, favorite: false });
    expect(loadHistory(store)).toEqual(history);
  });

  it("같은 단어를 다시 풀면 마지막 결과로 덮는다", () => {
    const store = memoryStore();
    recordAnswer(store, "a", false, 100);
    const history = recordAnswer(store, "a", true, 200);
    expect(history.words.a).toEqual({ last: "correct", at: 200, favorite: false });
  });

  it("즐겨찾기는 결과가 바뀌어도 남는다", () => {
    const store = memoryStore();
    recordAnswer(store, "a", true, 100);
    toggleFavorite(store, "a");
    const history = recordAnswer(store, "a", false, 200);
    expect(history.words.a).toEqual({ last: "wrong", at: 200, favorite: true });
  });

  it("Object 의 이름과 같은 아이디도 제 기록으로 다룬다", () => {
    const store = memoryStore();
    recordAnswer(store, "__proto__", true, 1);
    recordAnswer(store, "constructor", false, 2);
    const history = loadHistory(store);
    expect(Object.keys(history.words).sort()).toEqual(["__proto__", "constructor"]);
    expect(summary(history)).toEqual({ rounds: 0, known: 1, seen: 2 });
  });

  it("저장소가 던져도 기록을 돌려준다(이번 실행 동안만 잃는다)", () => {
    expect(recordAnswer(brokenStore, "a", true, 1).words.a?.last).toBe("correct");
  });
});

describe("recordRoundDone", () => {
  it("판 수를 하나 올린다", () => {
    const store = memoryStore();
    recordRoundDone(store);
    expect(recordRoundDone(store).rounds).toBe(2);
    expect(loadHistory(store).rounds).toBe(2);
  });
});

describe("toggleFavorite", () => {
  it("켰다 끈다", () => {
    const store = memoryStore();
    recordAnswer(store, "a", true, 1);
    expect(toggleFavorite(store, "a").words.a?.favorite).toBe(true);
    expect(toggleFavorite(store, "a").words.a?.favorite).toBe(false);
  });

  it("풀어 본 적 없는 단어는 바꾸지 않는다 (마지막 결과가 없으면 기록을 만들 수 없다)", () => {
    const store = memoryStore();
    expect(toggleFavorite(store, "a")).toEqual(EMPTY);
    expect(store.data.has(HISTORY_KEY)).toBe(false);
  });
});

describe("wrongWordIds", () => {
  const history: History = {
    rounds: 1,
    words: {
      a: { last: "wrong", at: 1, favorite: false },
      b: { last: "correct", at: 2, favorite: false },
      gone: { last: "wrong", at: 3, favorite: true },
      c: { last: "wrong", at: 4, favorite: false },
    },
  };

  it("마지막에 틀린 단어만, 지금 단어 목록 순서로", () => {
    expect(wrongWordIds(history, [word("c"), word("b"), word("a")])).toEqual(["c", "a"]);
  });

  it("목록에서 사라진 단어는 없다", () => {
    expect(wrongWordIds(history, [word("a"), word("b")])).toEqual(["a"]);
  });

  it("Object 의 이름과 같은 아이디는 기록이 없으면 틀린 것이 아니다", () => {
    expect(wrongWordIds(EMPTY, [word("constructor"), word("toString")])).toEqual([]);
  });
});

describe("summary", () => {
  it("판 수 · 맞힌 단어 수 · 본 단어 수", () => {
    const history: History = {
      rounds: 3,
      words: { a: { last: "wrong", at: 1, favorite: false }, b: { last: "correct", at: 2, favorite: true }, c: { last: "correct", at: 3, favorite: false } },
    };
    expect(summary(history)).toEqual({ rounds: 3, known: 2, seen: 3 });
    expect(summary(EMPTY)).toEqual({ rounds: 0, known: 0, seen: 0 });
  });
});
