import { describe, expect, it } from "vitest";
import type { Question } from "../quiz-core/question";
import type { Word } from "../quiz-core/types";
import type { Progress } from "../quiz-state/progress";
import { answeredProps, armProps, roundStartProps } from "./props";

// 판은 2026-03-10 KST 정오에 시작했다. 새 말은 그날로부터 7일 안에 더한 말이다.
const STARTED = Date.UTC(2026, 2, 10, 3);
const word = (id: string, addedAt: string): Word => ({ id, word: `말${id}`, meaning: `뜻${id}`, examples: [], addedAt });
const FRESH = word("fresh", "2026-03-09");
const FRESH2 = word("fresh2", "2026-03-04");
const OLD = word("old", "2026-01-01");
const OUTSIDE = word("outside", "2026-03-10");
const WORDS = [FRESH, FRESH2, OLD, OUTSIDE];

const progress = (wordIds: string[]): Progress => ({ roundId: "r1", wordIds, answers: [], startedAt: STARTED });

describe("round_start 속성", () => {
  it("문제 수, 판에 든 새 말 수, 이어 푼 판인지", () => {
    expect(roundStartProps(progress(["fresh", "old", "fresh2"]), WORDS, false)).toEqual({ size: 3, newCount: 2, resumed: false });
  });

  it("판 밖의 새 말은 세지 않는다 (복습 판도 그 판에 든 새 말만 센다)", () => {
    expect(roundStartProps(progress(["old"]), WORDS, true)).toEqual({ size: 1, newCount: 0, resumed: true });
  });

  it("새 말인지는 오늘이 아니라 판을 시작한 날로 본다", () => {
    const later = { ...progress(["fresh"]), startedAt: Date.UTC(2026, 2, 20, 3) };
    expect(roundStartProps(later, WORDS, true).newCount).toBe(0);
  });
});

describe("question_answered 속성", () => {
  const question: Question = { wordId: "fresh", prompt: "말fresh", choices: ["a", "b", "c", "d"], answerIndex: 2, hasFunnyWrong: true };

  it("번호, 단어, 맞았는지, 새 말인지, 웃긴 오답이 있었는지", () => {
    expect(answeredProps({ progress: progress(["fresh"]), index: 0, question, word: FRESH, correct: true })).toStrictEqual({
      index: 0,
      wordId: "fresh",
      correct: true,
      isNew: true,
      funny: true,
    });
  });

  it("오래된 말 · 틀린 답 · 웃긴 오답 없음", () => {
    const plain: Question = { ...question, wordId: "old", prompt: "말old", hasFunnyWrong: false };
    expect(answeredProps({ progress: progress(["fresh", "old"]), index: 1, question: plain, word: OLD, correct: false })).toStrictEqual({
      index: 1,
      wordId: "old",
      correct: false,
      isNew: false,
      funny: false,
    });
  });
});

describe("armProps", () => {
  const base: Progress = { roundId: "r", wordIds: ["a"], answers: [], startedAt: STARTED };
  it("실험 칸이 없으면 빈 값", () => {
    expect(armProps(base)).toEqual({});
  });
  it("실험 칸들을 arms 글 하나로 싣는다", () => {
    expect(armProps({ ...base, arms: [{ exp: "funny-wrong-1", variant: "off" }] })).toEqual({ arms: "funny-wrong-1=off" });
    expect(armProps({ ...base, arms: [{ exp: "funny-wrong-2", variant: "on" }, { exp: "share-label-1", variant: "quiz" }] }))
      .toEqual({ arms: "funny-wrong-2=on;share-label-1=quiz" });
  });
  it("강제한 실험이 하나라도 있으면 forced: true", () => {
    expect(armProps({ ...base, arms: [{ exp: "funny-wrong-1", variant: "on" }, { exp: "share-label-1", variant: "quiz", forced: true }] }))
      .toEqual({ arms: "funny-wrong-1=on;share-label-1=quiz", forced: true });
  });
});
