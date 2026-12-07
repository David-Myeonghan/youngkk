import { describe, expect, it } from "vitest";
import type { Word } from "../../../quiz-core/types";
import type { History, WordRecord } from "../history/history";
import { FILTERS, WORDBOOK_COPY, emptyReason, leavesOnToggle, wordbookRows } from "./model";

const word = (id: string, text: string): Word => ({ id, word: text, meaning: `${text} 뜻`, examples: [], addedAt: "2026-11-01" });
// 목록 순서는 가나다순이 아니다: 정렬을 빼면 순서 시험이 잡는다.
const WORDS = [word("w1", "완내스"), word("w2", "갓생"), word("w3", "알잘딱깔센"), word("w4", "킹받다"), word("w5", "너또다")];

const rec = (last: WordRecord["last"], favorite = false): WordRecord => ({ last, at: 1, favorite });
const HISTORY: History = {
  rounds: 1,
  words: { w1: rec("wrong"), w2: rec("correct", true), w3: rec("wrong", true), gone: rec("wrong", true) },
};
const EMPTY: History = { rounds: 0, words: {} };

const ids = (rows: { id: string }[]) => rows.map((r) => r.id);

describe("wordbookRows", () => {
  it("풀어 본 단어만, 가나다순으로, 마지막 결과와 즐겨찾기를 같이", () => {
    expect(wordbookRows(WORDS, HISTORY, "all")).toEqual([
      { id: "w2", word: "갓생", meaning: "갓생 뜻", last: "correct", favorite: true },
      { id: "w3", word: "알잘딱깔센", meaning: "알잘딱깔센 뜻", last: "wrong", favorite: true },
      { id: "w1", word: "완내스", meaning: "완내스 뜻", last: "wrong", favorite: false },
    ]);
  });

  it("풀지 않은 단어는 없다", () => {
    const rows = wordbookRows(WORDS, HISTORY, "all");
    expect(ids(rows)).not.toContain("w4");
    expect(ids(rows)).not.toContain("w5");
    expect(wordbookRows(WORDS, EMPTY, "all")).toEqual([]);
  });

  it("아이디가 Object 의 이름(constructor)이어도 풀지 않았으면 없다", () => {
    expect(wordbookRows([word("constructor", "생성자")], EMPTY, "all")).toEqual([]);
  });

  it("지금 목록에서 사라진 단어는 기록이 있어도 없다", () => {
    for (const filter of ["all", "wrong", "favorite"] as const) {
      expect(ids(wordbookRows(WORDS, HISTORY, filter))).not.toContain("gone");
    }
  });

  it("「틀린 것」은 마지막에 틀린 단어만", () => {
    expect(ids(wordbookRows(WORDS, HISTORY, "wrong"))).toEqual(["w3", "w1"]);
  });

  it("「즐겨찾기」는 별을 단 단어만", () => {
    expect(ids(wordbookRows(WORDS, HISTORY, "favorite"))).toEqual(["w2", "w3"]);
  });
});

describe("emptyReason", () => {
  const all = wordbookRows(WORDS, HISTORY, "all");

  it("아무것도 풀지 않았으면 어느 거르기든 none-yet", () => {
    for (const filter of ["all", "wrong", "favorite"] as const) {
      expect(emptyReason([], filter)).toBe("none-yet");
    }
  });

  it("푼 단어는 있는데 거르기에 맞는 것이 없으면 no-match", () => {
    const noFavorite = wordbookRows(WORDS, { rounds: 1, words: { w1: rec("wrong") } }, "all");
    expect(emptyReason(noFavorite, "favorite")).toBe("no-match");
    const noWrong = wordbookRows(WORDS, { rounds: 1, words: { w2: rec("correct", true) } }, "all");
    expect(emptyReason(noWrong, "wrong")).toBe("no-match");
  });

  it("맞는 것이 있으면 null", () => {
    for (const filter of ["all", "wrong", "favorite"] as const) {
      expect(emptyReason(all, filter)).toBeNull();
    }
  });
});

describe("글", () => {
  it("거르기 셋과 빈 단어장 글", () => {
    expect(FILTERS).toEqual([
      { key: "all", label: "전체" },
      { key: "wrong", label: "틀린 것" },
      { key: "favorite", label: "즐겨찾기" },
    ]);
    expect(WORDBOOK_COPY).toEqual({
      title: "단어장",
      noneYet: "한 판을 풀면 여기에 모여요",
      noMatch: "여기에 해당하는 단어가 아직 없어요",
      review: "다시 풀기",
      favorite: "즐겨찾기",
    });
  });
});

describe("즐겨찾기에서 별을 끈 줄이 밀려 나가는 동안", () => {
  // w1 은 즐겨찾기가 아니다(방금 별을 끈 줄과 같은 모양)
  it("leaving 에 든 줄은 거르기에 안 맞아도 제자리(가나다순)에 남는다", () => {
    expect(ids(wordbookRows(WORDS, HISTORY, "favorite", new Set(["w1"])))).toEqual(["w2", "w3", "w1"]);
    expect(ids(wordbookRows(WORDS, HISTORY, "favorite"))).toEqual(["w2", "w3"]);
  });

  it("leaving 이 있어도 풀지 않은 단어나 사라진 단어는 생기지 않는다", () => {
    expect(ids(wordbookRows(WORDS, HISTORY, "favorite", new Set(["w4", "gone"])))).toEqual(["w2", "w3"]);
  });

  it("밀어내는 것은 즐겨찾기 거르기에서 별을 끌 때뿐이다", () => {
    expect(leavesOnToggle("favorite", false)).toBe(true);
    expect(leavesOnToggle("favorite", true)).toBe(false);
    expect(leavesOnToggle("all", false)).toBe(false);
    expect(leavesOnToggle("wrong", false)).toBe(false);
  });
});
