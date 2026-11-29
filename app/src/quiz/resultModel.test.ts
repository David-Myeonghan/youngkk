import { describe, expect, it } from "vitest";
import type { Word } from "../../../quiz-core/types";
import { RESULT_COPY } from "../../../quiz-core/score";
import type { Progress } from "../../../quiz-state/progress";
import { RESULT_ACTIONS, resultModel } from "./resultModel";

const word = (i: number): Word => ({ id: `w${i}`, word: `단어${i}`, meaning: `뜻${i}`, examples: [], addedAt: "2026-01-01" });
const WORDS = Array.from({ length: 12 }, (_, i) => word(i));
const ORIGIN = "https://quiz.example.com";

const finished = (correctCount: number): Progress => ({
  roundId: "r",
  wordIds: WORDS.slice(0, 10).map((w) => w.id),
  answers: WORDS.slice(0, 10).map((w, i) => ({ wordId: w.id, choice: 0, correct: i < correctCount })),
  startedAt: 0,
});

describe("resultModel", () => {
  it("버튼 글", () => {
    expect(RESULT_ACTIONS).toEqual({ share: "공유하기", again: "한 판 더", home: "처음으로" });
  });

  it("점수, 읽어 줄 글, 등급 문구", () => {
    const model = resultModel(finished(7), WORDS, ORIGIN);
    expect(model.score).toBe("7 / 10");
    expect(model.scoreLabel).toBe("10문제 중 7개 맞혔어요.");
    expect(model.copy).toBe(RESULT_COPY["ko-KR"][3]);
  });

  it("공유 글과 주소는 맞힌 수를 쓴다 (웹과 같은 모양, 문제 수와 헷갈리면 잡힌다)", () => {
    expect(resultModel(finished(7), WORDS, ORIGIN).share).toEqual({
      title: "뭔말이야",
      text: `7점 — ${RESULT_COPY["ko-KR"][3]}`,
      url: "https://quiz.example.com/?r=7",
    });
  });

  it("이번 판의 단어를 푼 순서대로, 맞힘 · 틀림과 함께", () => {
    const rows = resultModel(finished(1), WORDS, ORIGIN).rows;
    expect(rows).toHaveLength(10);
    expect(rows[0]).toEqual({ wordId: "w0", word: "단어0", meaning: "뜻0", correct: true, mark: "맞힘", label: "단어0, 맞힘" });
    expect(rows[1]).toEqual({ wordId: "w1", word: "단어1", meaning: "뜻1", correct: false, mark: "틀림", label: "단어1, 틀림" });
  });
});
