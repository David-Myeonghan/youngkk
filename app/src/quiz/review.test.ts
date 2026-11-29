import { describe, expect, it } from "vitest";
import type { Word } from "../../../quiz-core/types";
import type { History } from "../history/history";
import { memoryStore } from "../testing/memoryStore";
import { wordbookRows } from "../wordbook/model";
import { position, segments } from "./questionModel";
import { reviewEntry } from "./review";
import { beginReview } from "./roundFlow";

const word = (i: number): Word => ({ id: `w${i}`, word: `단어${i}`, meaning: `뜻${i}`, examples: [], addedAt: "2026-01-01" });
const WORDS = Array.from({ length: 12 }, (_, i) => word(i));
const at = 1;

describe("reviewEntry", () => {
  it("지금 목록에 있는 틀린 단어와 「틀린 단어 다시 풀기 (n)」", () => {
    const history: History = {
      rounds: 1,
      words: {
        w1: { last: "wrong", at, favorite: false },
        w2: { last: "correct", at, favorite: false },
        w4: { last: "wrong", at, favorite: true },
        gone: { last: "wrong", at, favorite: false },
      },
    };
    expect(reviewEntry(history, WORDS)).toEqual({ wordIds: ["w1", "w4"], label: "틀린 단어 다시 풀기 (2)" });
  });

  it("틀린 단어가 없으면 null (버튼이 없다)", () => {
    expect(reviewEntry({ rounds: 0, words: {} }, WORDS)).toBeNull();
    expect(reviewEntry({ rounds: 1, words: { w1: { last: "correct", at, favorite: false }, gone: { last: "wrong", at, favorite: false } } }, WORDS)).toBeNull();
  });

  it("틀린 단어 하나 · 셋이면 판도 한 문제 · 세 문제다", () => {
    for (const count of [1, 3]) {
      const history: History = {
        rounds: 1,
        words: Object.fromEntries(WORDS.slice(0, count).map((w) => [w.id, { last: "wrong" as const, at, favorite: false }])),
      };
      const entry = reviewEntry(history, WORDS);
      if (entry === null) throw new Error("틀린 단어가 있는데 null");
      expect(entry.label).toBe(`틀린 단어 다시 풀기 (${count})`);
      const progress = beginReview(memoryStore(), entry.wordIds, 0);
      expect(progress.wordIds).toHaveLength(count);
      // 위쪽 「n / N」과 진행 막대도 판 크기를 따른다
      expect(position(0, progress.wordIds.length).text).toBe(`1 / ${count}`);
      expect(segments(0, progress.wordIds.length)).toHaveLength(count);
    }
  });

  it("단어장 「틀린 것」의 줄과 같은 단어다 (「다시 풀기」도 이 단어로 판을 만든다)", () => {
    const history: History = {
      rounds: 1,
      words: {
        w3: { last: "wrong", at, favorite: false },
        w7: { last: "wrong", at, favorite: true },
        w8: { last: "correct", at, favorite: true },
        gone: { last: "wrong", at, favorite: false },
      },
    };
    const entry = reviewEntry(history, WORDS);
    if (entry === null) throw new Error("틀린 단어가 있는데 null");
    expect([...entry.wordIds].sort()).toEqual(["w3", "w7"]);
    expect([...entry.wordIds].sort()).toEqual(wordbookRows(WORDS, history, "wrong").map((r) => r.id).sort());
  });
});
