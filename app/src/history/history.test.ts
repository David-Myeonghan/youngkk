import { describe, expect, it } from "vitest";
import type { Word } from "../../../quiz-core/types";
import { brokenStore, memoryStore } from "../testing/memoryStore";
import {
  HISTORY_KEY,
  loadHistory,
  recordAnswer,
  recordRoundDone,
  solvedAt,
  streak,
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

describe("loadHistory — 최고 점수 · 판을 끝낸 날", () => {
  it("옛 기록(best · days 없음)도 그대로 읽힌다", () => {
    const old = { rounds: 4, words: { a: { last: "correct", at: 1, favorite: false } } };
    const history = loadHistory(memoryStore({ [HISTORY_KEY]: JSON.stringify(old) }));
    expect(history).toEqual(old);
    expect(history.best ?? 0).toBe(0);
    expect(history.days ?? []).toEqual([]);
  });

  it("최고 점수와 날짜를 읽는다", () => {
    const text = JSON.stringify({ rounds: 2, words: {}, best: 7, days: ["2026-12-06", "2026-12-07"] });
    expect(loadHistory(memoryStore({ [HISTORY_KEY]: text }))).toEqual({ rounds: 2, words: {}, best: 7, days: ["2026-12-06", "2026-12-07"] });
  });

  it.each([-1, 1.5, "7", 11, null])("최고 점수 모양이 틀리면(%s) 그것만 버린다", (best) => {
    const text = JSON.stringify({ rounds: 2, words: {}, best });
    expect(loadHistory(memoryStore({ [HISTORY_KEY]: text }))).toEqual({ rounds: 2, words: {} });
  });

  it("날짜 목록은 날짜 모양인 것만, 중복 없이, 날짜 순으로 읽는다", () => {
    const text = JSON.stringify({ rounds: 2, words: {}, days: ["2026-12-07", 3, "어제", "2026-12-05", "2026-12-07", "2026-13-01"] });
    expect(loadHistory(memoryStore({ [HISTORY_KEY]: text })).days).toEqual(["2026-12-05", "2026-12-07"]);
  });

  it("날짜 목록이 배열이 아니면 그것만 버린다", () => {
    const text = JSON.stringify({ rounds: 2, words: {}, days: "2026-12-07" });
    expect(loadHistory(memoryStore({ [HISTORY_KEY]: text }))).toEqual({ rounds: 2, words: {} });
  });
});

describe("recordRoundDone", () => {
  const ten = (correct: number, today = "2026-12-07") => ({ correct, total: 10, today });

  it("판 수를 하나 올린다", () => {
    const store = memoryStore();
    recordRoundDone(store, ten(3));
    expect(recordRoundDone(store, ten(3)).rounds).toBe(2);
    expect(loadHistory(store).rounds).toBe(2);
  });

  it("열 문제 판의 맞힌 수 가운데 가장 큰 것을 최고 점수로 남긴다", () => {
    const store = memoryStore();
    expect(recordRoundDone(store, ten(6)).best).toBe(6);
    expect(recordRoundDone(store, ten(4)).best).toBe(6);
    expect(recordRoundDone(store, ten(9)).best).toBe(9);
    expect(loadHistory(store).best).toBe(9);
  });

  it("열 문제가 아닌 판(작은 복습 판)은 최고 점수에 넣지 않는다", () => {
    const store = memoryStore();
    recordRoundDone(store, ten(2));
    const history = recordRoundDone(store, { correct: 4, total: 4, today: "2026-12-07" });
    expect(history.best).toBe(2);
    expect(history.rounds).toBe(2);
    expect(recordRoundDone(memoryStore(), { correct: 3, total: 3, today: "2026-12-07" }).best ?? 0).toBe(0);
  });

  it("판을 끝낸 날을 중복 없이 적는다", () => {
    const store = memoryStore();
    recordRoundDone(store, ten(1, "2026-12-06"));
    recordRoundDone(store, ten(1, "2026-12-07"));
    expect(recordRoundDone(store, ten(1, "2026-12-07")).days).toEqual(["2026-12-06", "2026-12-07"]);
  });

  // from 부터 step 일 간격으로 count 개의 날짜
  const dates = (from: string, count: number, step = 1) => {
    const start = Date.parse(`${from}T00:00:00Z`);
    return Array.from({ length: count }, (_, i) => new Date(start + i * step * 86_400_000).toISOString().slice(0, 10));
  };

  it("끝에 이어진 날 앞쪽(끊긴 날들)은 최근 60개만 남긴다", () => {
    const scattered = dates("2026-08-01", 61, 2); // 이틀 간격이라 서로 이어지지 않는다
    const store = memoryStore({ [HISTORY_KEY]: JSON.stringify({ rounds: 61, words: {}, days: scattered }) });
    const after = recordRoundDone(store, ten(1, "2026-12-07")).days ?? [];
    expect(after).toHaveLength(61);
    expect(after[0]).toBe(scattered[1]);
    expect(after.at(-1)).toBe("2026-12-07");
    expect(loadHistory(store).days).toEqual(after);
  });

  it("61일 이어 풀면 61일을 다 남기고 연속으로 푼 날도 61이다", () => {
    const sixty = dates("2026-10-08", 60); // 10-08 ~ 12-06
    expect(sixty.at(-1)).toBe("2026-12-06");
    const store = memoryStore({ [HISTORY_KEY]: JSON.stringify({ rounds: 60, words: {}, days: sixty }) });
    const after = recordRoundDone(store, ten(1, "2026-12-07")).days ?? [];
    expect(after).toHaveLength(61);
    expect(streak(after, "2026-12-07")).toBe(61);
    expect(streak(loadHistory(store).days ?? [], "2026-12-07")).toBe(61);
  });

  it("오래 이어진 구간은 전부, 그 앞의 끊긴 날들은 60개까지 남긴다", () => {
    const before = dates("2026-01-01", 70, 2); // 01-01 ~ 05-19, 이틀 간격
    const run = dates("2026-08-04", 125); // 08-04 ~ 12-06, 매일
    expect(run.at(-1)).toBe("2026-12-06");
    const store = memoryStore({ [HISTORY_KEY]: JSON.stringify({ rounds: 195, words: {}, days: [...before, ...run] }) });
    const after = recordRoundDone(store, ten(1, "2026-12-07")).days ?? [];
    expect(after).toEqual([...before.slice(-60), ...run, "2026-12-07"]);
    expect(streak(after, "2026-12-07")).toBe(126);
  });
});

describe("streak — 연속으로 푼 날", () => {
  const TODAY = "2026-12-07";

  it("아무 날도 없으면 0", () => {
    expect(streak([], TODAY)).toBe(0);
  });

  it("오늘까지 이어진 날 수", () => {
    expect(streak(["2026-12-05", "2026-12-06", "2026-12-07"], TODAY)).toBe(3);
    expect(streak(["2026-12-07"], TODAY)).toBe(1);
  });

  it("오늘 아직 안 풀었어도 어제까지 이어졌으면 그 수", () => {
    expect(streak(["2026-12-04", "2026-12-05", "2026-12-06"], TODAY)).toBe(3);
  });

  it("어제도 오늘도 안 풀었으면 0", () => {
    expect(streak(["2026-12-04", "2026-12-05"], TODAY)).toBe(0);
  });

  it("끊긴 앞쪽은 세지 않는다", () => {
    expect(streak(["2026-12-01", "2026-12-02", "2026-12-05", "2026-12-06", "2026-12-07"], TODAY)).toBe(3);
  });

  it("같은 날이 두 번 있어도 하루로 센다, 순서와 상관없다", () => {
    expect(streak(["2026-12-07", "2026-12-06", "2026-12-07", "2026-12-06"], TODAY)).toBe(2);
  });

  it("달 · 해를 넘어 이어진다", () => {
    expect(streak(["2026-11-30", "2026-12-01"], "2026-12-01")).toBe(2);
    expect(streak(["2026-12-31", "2027-01-01"], "2027-01-02")).toBe(2);
  });

  it("오늘보다 뒤의 날(기기 시계가 돌아감)은 세지 않는다", () => {
    expect(streak(["2026-12-08", "2026-12-07"], TODAY)).toBe(1);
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

describe("solvedAt", () => {
  it("마지막에 맞힌 단어만, 맞힌 때와 함께", () => {
    const history: History = {
      rounds: 1,
      words: {
        a: { last: "correct", at: 5, favorite: false },
        b: { last: "wrong", at: 6, favorite: true },
        c: { last: "correct", at: 7, favorite: true },
      },
    };
    expect([...solvedAt(history)]).toEqual([
      ["a", 5],
      ["c", 7],
    ]);
  });
});
