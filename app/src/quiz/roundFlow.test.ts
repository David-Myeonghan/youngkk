import { describe, expect, it } from "vitest";
import type { Word } from "../../../quiz-core/types";
import { COMPLETED_KEY } from "../../../quiz-state/completed";
import { PROGRESS_KEY, loadProgress, saveProgress, type Progress, type RoundChoice } from "../../../quiz-state/progress";
import { loadHistory } from "../history/history";
import { memoryStore } from "../testing/memoryStore";
import { beginReview, beginRound, checkResume, DEFAULT_CHOICE, finish, pick, questionFor, roundState } from "./roundFlow";

const NOW = new Date(2026, 10, 23, 12).getTime();
const HOUR = 3_600_000;

const word = (i: number): Word => ({
  id: `w${i}`,
  word: `단어${i}`,
  meaning: `뜻${i}`,
  examples: [`예문${i}`],
  funnyWrong: [`엉뚱${i}`],
  addedAt: "2026-01-01",
});
const words = (n: number) => Array.from({ length: n }, (_, i) => word(i));
const WORDS = words(20);

let seq = 0;
const progressOf = (wordIds: string[], answers: Progress["answers"] = []): Progress => ({
  roundId: `fixed-${++seq}`,
  wordIds,
  answers,
  startedAt: NOW,
});

/** 앞에서부터 count 문제를 정답으로 푼 판. */
function solved(store: ReturnType<typeof memoryStore>, progress: Progress, count: number): Progress {
  let next = progress;
  for (let i = 0; i < count; i++) {
    const question = questionFor(next, WORDS, i);
    if (question === null) throw new Error("문제를 못 만들었다");
    next = pick(store, next, WORDS, i, question.answerIndex, NOW).progress;
  }
  return next;
}

describe("beginRound", () => {
  it("10문제 판을 만들어 저장한다", () => {
    const store = memoryStore();
    const progress = beginRound(store, WORDS, NOW);
    expect(progress.wordIds).toHaveLength(10);
    expect(progress.answers).toEqual([]);
    expect(progress.startedAt).toBe(NOW);
    expect(loadProgress(store, NOW)).toEqual(progress);
  });

  it("부를 때마다 다른 판 아이디", () => {
    const store = memoryStore();
    expect(beginRound(store, WORDS, NOW).roundId).not.toBe(beginRound(store, WORDS, NOW).roundId);
  });

  it("새 판이 풀던 판을 덮는다", () => {
    const store = memoryStore();
    const first = beginRound(store, WORDS, NOW);
    const second = beginRound(store, WORDS, NOW);
    expect(loadProgress(store, NOW)?.roundId).toBe(second.roundId);
    expect(second.roundId).not.toBe(first.roundId);
  });
});

describe("beginReview", () => {
  it("고른 단어로만 판을 만들어 저장한다", () => {
    const store = memoryStore();
    const progress = beginReview(store, ["w3", "w5", "w7"], NOW);
    expect([...progress.wordIds].sort()).toEqual(["w3", "w5", "w7"]);
    expect(loadProgress(store, NOW)).toEqual(progress);
  });
});

describe("checkResume", () => {
  it("저장된 판이 없으면 none", () => {
    expect(checkResume(memoryStore(), WORDS, NOW)).toEqual({ kind: "none" });
  });

  it("풀던 판이면 resume", () => {
    const store = memoryStore();
    const progress = solved(store, beginRound(store, WORDS, NOW), 3);
    expect(checkResume(store, WORDS, NOW)).toEqual({ kind: "resume", progress });
  });

  it("다 풀었는데 결과를 보지 않은 판(마지막 카드에서 닫음 · 앱이 꺼짐)은 result", () => {
    const store = memoryStore();
    const progress = solved(store, beginRound(store, WORDS, NOW), 10);
    expect(checkResume(store, WORDS, NOW)).toEqual({ kind: "result", progress });
  });

  it("결과까지 본 판은 none (지우지는 않는다 — 다음 새 판이 덮는다)", () => {
    const store = memoryStore();
    finish(store, solved(store, beginRound(store, WORDS, NOW), 10), NOW);
    expect(checkResume(store, WORDS, NOW)).toEqual({ kind: "none" });
    expect(store.data.has(PROGRESS_KEY)).toBe(true);
  });

  it("6시간이 지난 판은 none", () => {
    const store = memoryStore();
    beginRound(store, WORDS, NOW);
    expect(checkResume(store, WORDS, NOW + 6 * HOUR - 1).kind).toBe("resume");
    expect(checkResume(store, WORDS, NOW + 6 * HOUR + 1)).toEqual({ kind: "none" });
  });

  it("단어 목록이 바뀌어 판의 단어가 사라졌으면 words-changed 이고 저장된 판을 지운다", () => {
    const store = memoryStore();
    saveProgress(store, progressOf(["w1", "w2", "gone"]));
    expect(checkResume(store, WORDS, NOW)).toEqual({ kind: "words-changed" });
    expect(store.data.has(PROGRESS_KEY)).toBe(false);
  });

  it("이미 푼 문제의 단어만 사라져도 판을 버린다 (결과 화면의 단어 목록을 못 만든다)", () => {
    const store = memoryStore();
    saveProgress(store, progressOf(["gone", "w2"], [{ wordId: "gone", choice: 0, correct: true }]));
    expect(checkResume(store, WORDS, NOW)).toEqual({ kind: "words-changed" });
  });

  it("다 푼 판도 단어가 사라졌으면 words-changed", () => {
    const store = memoryStore();
    saveProgress(store, progressOf(["gone"], [{ wordId: "gone", choice: 0, correct: true }]));
    expect(checkResume(store, WORDS, NOW)).toEqual({ kind: "words-changed" });
    expect(store.data.has(PROGRESS_KEY)).toBe(false);
  });
});

describe("roundState", () => {
  it("판이 없으면 none", () => {
    expect(roundState(memoryStore(), null)).toEqual({ kind: "none" });
  });

  it("덜 푼 판은 resume", () => {
    const progress = progressOf(["w1", "w2"], [{ wordId: "w1", choice: 0, correct: true }]);
    expect(roundState(memoryStore(), progress)).toEqual({ kind: "resume", progress });
  });

  it("다 풀고 완주가 안 적힌 판은 result, 적힌 판은 none", () => {
    const store = memoryStore();
    const progress = progressOf(["w1"], [{ wordId: "w1", choice: 0, correct: true }]);
    expect(roundState(store, progress)).toEqual({ kind: "result", progress });
    finish(store, progress, NOW);
    expect(roundState(store, progress)).toEqual({ kind: "none" });
  });
});

describe("판의 웃긴 오답 · 실험 칸", () => {
  it("판을 만들 때 고른 값을 판에 같이 저장하고, 다시 읽어도 같다", () => {
    const store = memoryStore();
    const choice = {
      funnyWrong: false, shareLabel: "quiz", resultCopy: "new",
      arms: [{ exp: "funny-wrong-1", variant: "off" }, { exp: "share-label-1", variant: "quiz" }],
    } as const satisfies RoundChoice;
    const progress = beginRound(store, WORDS, NOW, { ...choice, arms: [...choice.arms] });
    expect(progress).toMatchObject({ funnyWrong: false, shareLabel: "quiz", resultCopy: "new", arms: choice.arms });
    const resumed = checkResume(store, WORDS, NOW);
    expect(resumed).toEqual({ kind: "resume", progress });
    const review = beginReview(store, ["w3", "w5"], NOW, { ...DEFAULT_CHOICE, funnyWrong: true });
    expect(review.funnyWrong).toBe(true);
    expect("arms" in review).toBe(false);
  });

  it("값을 안 주면 웃긴 오답을 섞고 실험 칸이 없다", () => {
    const progress = beginRound(memoryStore(), WORDS, NOW);
    expect(progress).toMatchObject({ funnyWrong: true, shareLabel: "share", resultCopy: "now" });
    expect("arms" in progress).toBe(false);
  });
});

describe("questionFor", () => {
  it("옛 판(웃긴 오답 칸 없음)은 웃긴 오답을 섞는다", () => {
    const progress = progressOf(WORDS.slice(0, 10).map((w) => w.id));
    const questions = progress.wordIds.map((_, i) => questionFor(progress, WORDS, i));
    expect(questions.map((q) => q?.hasFunnyWrong)).toEqual(progress.wordIds.map(() => true));
  });

  it("판에 적힌 값을 따른다: funnyWrong false 면 한 문제도 웃긴 오답이 없다", () => {
    const ids = WORDS.slice(0, 10).map((w) => w.id);
    const off = { ...progressOf(ids), funnyWrong: false };
    const on = { ...progressOf(ids), funnyWrong: true };
    expect(ids.map((_, i) => questionFor(off, WORDS, i)?.hasFunnyWrong)).toEqual(ids.map(() => false));
    expect(ids.map((_, i) => questionFor(on, WORDS, i)?.hasFunnyWrong)).toEqual(ids.map(() => true));
  });

  it("같은 판 같은 번호면 같은 문제 (이어 풀어도 보기가 같다)", () => {
    const progress = progressOf(["w1", "w2"]);
    expect(questionFor(progress, WORDS, 1)).toEqual(questionFor({ ...progress }, WORDS, 1));
  });

  it("단어가 없으면 null", () => {
    expect(questionFor(progressOf(["gone"]), WORDS, 0)).toBeNull();
  });
});

describe("pick", () => {
  it("맞힌 답을 판과 기록에 남긴다", () => {
    const store = memoryStore();
    const progress = beginRound(store, WORDS, NOW);
    const question = questionFor(progress, WORDS, 0);
    if (question === null) throw new Error("문제를 못 만들었다");
    const result = pick(store, progress, WORDS, 0, question.answerIndex, NOW);
    expect(result.correct).toBe(true);
    expect(result.question).toEqual(question);
    expect(result.progress.answers).toEqual([{ wordId: question.wordId, choice: question.answerIndex, correct: true }]);
    expect(loadProgress(store, NOW)).toEqual(result.progress);
    expect(loadHistory(store).words[question.wordId]).toEqual({ last: "correct", at: NOW, favorite: false });
  });

  it("틀린 답은 wrong 으로 남긴다", () => {
    const store = memoryStore();
    const progress = beginRound(store, WORDS, NOW);
    const question = questionFor(progress, WORDS, 0);
    if (question === null) throw new Error("문제를 못 만들었다");
    const wrong = (question.answerIndex + 1) % question.choices.length;
    const result = pick(store, progress, WORDS, 0, wrong, NOW);
    expect(result.correct).toBe(false);
    expect(result.progress.answers[0]).toMatchObject({ choice: wrong, correct: false });
    expect(loadHistory(store).words[question.wordId]?.last).toBe("wrong");
  });

  it("이미 답한 번호를 다시 누르면 판도 기록도 그대로다", () => {
    const store = memoryStore();
    const first = solved(store, beginRound(store, WORDS, NOW), 1);
    const before = loadHistory(store);
    const again = pick(store, first, WORDS, 0, 3, NOW + 1000);
    expect(again.progress).toBe(first);
    expect(loadHistory(store)).toEqual(before);
    expect(loadProgress(store, NOW)).toEqual(first);
  });

  it("문제를 만들 수 없는 번호면 던진다 (부르는 쪽이 questionFor 로 먼저 본다)", () => {
    expect(() => pick(memoryStore(), progressOf(["gone"]), WORDS, 0, 0, NOW)).toThrow();
  });
});

describe("finish", () => {
  it("처음 끝내면 firstTime 이고 푼 판 수를 하나 올린다", () => {
    const store = memoryStore();
    const done = solved(store, beginRound(store, WORDS, NOW), 10);
    expect(finish(store, done, NOW)).toEqual({ firstTime: true });
    expect(loadHistory(store).rounds).toBe(1);
    expect(store.data.get(COMPLETED_KEY)).toBe(done.roundId);
  });

  it("같은 판을 다시 끝내도 푼 판 수는 그대로다", () => {
    const store = memoryStore();
    const done = solved(store, beginRound(store, WORDS, NOW), 10);
    finish(store, done, NOW);
    expect(finish(store, done, NOW)).toEqual({ firstTime: false });
    expect(loadHistory(store).rounds).toBe(1);
  });

  it("끝낸 열 문제 판의 맞힌 수를 최고 점수로, 기기 날짜를 판을 끝낸 날로 적는다", () => {
    const store = memoryStore();
    finish(store, solved(store, beginRound(store, WORDS, NOW), 10), NOW);
    expect(loadHistory(store)).toMatchObject({ rounds: 1, best: 10, days: ["2026-11-23"] });
  });

  it("복습 판(열 문제보다 작음)은 판 수와 날짜만 적고 최고 점수는 그대로다", () => {
    const store = memoryStore();
    const review = beginReview(store, ["w0", "w1", "w2"], NOW);
    finish(store, solved(store, review, 3), NOW + 24 * HOUR);
    const history = loadHistory(store);
    expect(history.rounds).toBe(1);
    expect(history.best ?? 0).toBe(0);
    expect(history.days).toEqual(["2026-11-24"]);
  });

  it("같은 판을 다시 끝내도 날짜 · 최고 점수를 다시 적지 않는다", () => {
    const store = memoryStore();
    const done = solved(store, beginRound(store, WORDS, NOW), 10);
    finish(store, done, NOW);
    finish(store, done, NOW + 24 * HOUR);
    expect(loadHistory(store).days).toEqual(["2026-11-23"]);
  });
});

describe("beginRound — 맞힌 단어 빼기", () => {
  it("맞힌 단어는 다음 판에 없고, 틀린 단어는 다시 나온다", () => {
    // 19개 중 9개를 맞히면 남은 10개(틀린 1개 + 안 푼 9개)가 그대로 다음 판이 된다.
    const nineteen = words(19);
    const store = memoryStore();
    const first = beginRound(store, nineteen, NOW);
    let next = first;
    for (let i = 0; i < 9; i++) {
      const question = questionFor(next, nineteen, i);
      if (question === null) throw new Error("문제를 못 만들었다");
      next = pick(store, next, nineteen, i, question.answerIndex, NOW).progress;
    }
    const last = questionFor(next, nineteen, 9);
    if (last === null) throw new Error("문제를 못 만들었다");
    pick(store, next, nineteen, 9, (last.answerIndex + 1) % last.choices.length, NOW);
    const wrongId = first.wordIds[9];
    const right = new Set(first.wordIds.slice(0, 9));
    const second = beginRound(store, nineteen, NOW + HOUR);
    expect(second.wordIds.filter((id) => right.has(id))).toEqual([]);
    expect(second.wordIds).toContain(wrongId);
  });
});
