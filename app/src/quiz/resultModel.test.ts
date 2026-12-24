import { describe, expect, it } from "vitest";
import type { Word } from "../../../quiz-core/types";
import { RESULT_COPY, RESULT_COPY_NEW } from "../../../quiz-core/score";
import type { Progress } from "../../../quiz-state/progress";
import { RESULT_ACTIONS, SHARE_LABELS, markOf, resultModel } from "./resultModel";

const word = (i: number): Word => ({ id: `w${i}`, word: `단어${i}`, meaning: `뜻${i}`, examples: [], addedAt: "2026-01-01" });
const WORDS = Array.from({ length: 12 }, (_, i) => word(i));
const ORIGIN = "https://quiz.example.com";

const finished = (correctCount: number, total = 10): Progress => ({
  roundId: "r",
  wordIds: WORDS.slice(0, total).map((w) => w.id),
  answers: WORDS.slice(0, total).map((w, i) => ({ wordId: w.id, choice: 0, correct: i < correctCount })),
  startedAt: 0,
});

describe("resultModel", () => {
  it("버튼 글", () => {
    expect(RESULT_ACTIONS).toEqual({ again: "한 판 더", home: "처음으로" });
    expect(SHARE_LABELS).toEqual({ share: "공유하기", quiz: "친구한테 문제 내기" });
  });

  it("공유 버튼 글은 판의 shareLabel 을 따르고, 옛 판은 「공유하기」", () => {
    expect(resultModel(finished(7), WORDS, ORIGIN).shareLabel).toBe("공유하기");
    expect(resultModel({ ...finished(7), shareLabel: "share" }, WORDS, ORIGIN).shareLabel).toBe("공유하기");
    expect(resultModel({ ...finished(7), shareLabel: "quiz" }, WORDS, ORIGIN).shareLabel).toBe("친구한테 문제 내기");
  });

  it("등급 문구는 판의 resultCopy 를 따르고, 공유 글에도 같은 문구가 들어간다", () => {
    const now = resultModel({ ...finished(7), resultCopy: "now" }, WORDS, ORIGIN);
    const fresh = resultModel({ ...finished(7), resultCopy: "new" }, WORDS, ORIGIN);
    expect(now.copy).toBe(RESULT_COPY["ko-KR"][3]);
    expect(fresh.copy).toBe(RESULT_COPY_NEW["ko-KR"][3]);
    expect(fresh.share?.text).toBe(`7점 — ${RESULT_COPY_NEW["ko-KR"][3]}`);
  });

  it("실험 중에 만든 판의 공유 주소에는 실험 묶음(x)을 붙인다", () => {
    const arms = [{ exp: "funny-wrong-2", variant: "on" }, { exp: "share-label-1", variant: "quiz" }];
    expect(resultModel({ ...finished(7), arms }, WORDS, ORIGIN).share?.url).toBe("https://quiz.example.com/?r=7&x=funny-wrong-2.on~share-label-1.quiz");
  });

  it("테스트 도구로 고른 실험이 하나라도 있으면 x 를 붙이지 않는다(열림 숫자에서 뺀다)", () => {
    const arms = [{ exp: "funny-wrong-2", variant: "on" }, { exp: "share-label-1", variant: "quiz", forced: true as const }];
    expect(resultModel({ ...finished(7), arms }, WORDS, ORIGIN).share?.url).toBe("https://quiz.example.com/?r=7");
  });

  it("점수, 읽어 줄 글, 등급 문구", () => {
    const model = resultModel(finished(7), WORDS, ORIGIN);
    expect(model.score).toBe("7 / 10");
    expect(model.scoreLabel).toBe("10문제 중 7개 맞혔어요.");
    expect(model.copy).toBe(RESULT_COPY["ko-KR"][3]);
  });

  it("공유 글과 주소는 맞힌 수를 쓴다 (웹과 같은 모양, 문제 수와 헷갈리면 잡힌다)", () => {
    expect(resultModel(finished(7), WORDS, ORIGIN).share).toEqual({
      title: "모래",
      text: `7점 — ${RESULT_COPY["ko-KR"][3]}`,
      url: "https://quiz.example.com/?r=7",
    });
  });

  it("이번 판의 단어를 푼 순서대로, 맞힘 · 틀림과 함께", () => {
    const rows = resultModel(finished(1), WORDS, ORIGIN).rows;
    expect(rows).toHaveLength(10);
    expect(rows[0]).toEqual({ wordId: "w0", word: "단어0", meaning: "뜻0", correct: true });
    expect(rows[1]).toEqual({ wordId: "w1", word: "단어1", meaning: "뜻1", correct: false });
  });

  it("단어 줄의 표시와 읽어 줄 글 (결과 · 단어장이 같이 쓴다)", () => {
    expect(markOf("단어0", true)).toEqual({ mark: "맞힘", label: "단어0, 맞힘" });
    expect(markOf("단어1", false)).toEqual({ mark: "틀림", label: "단어1, 틀림" });
  });

  // 틀린 단어 다시 풀기는 열 문제보다 작은 판이다. 등급은 맞힌 비율로 정한다.
  it.each([
    [1, 1, "1 / 1", "1문제 중 1개 맞혔어요.", 4],
    [0, 1, "0 / 1", "1문제 중 0개 맞혔어요.", 0],
    [1, 3, "1 / 3", "3문제 중 1개 맞혔어요.", 1],
    [2, 3, "2 / 3", "3문제 중 2개 맞혔어요.", 2],
    [3, 3, "3 / 3", "3문제 중 3개 맞혔어요.", 4],
  ] as const)("작은 판 %i/%i: 점수 · 읽어 줄 글 · 등급", (correct, total, scoreText, label, tier) => {
    const model = resultModel(finished(correct, total), WORDS, ORIGIN);
    expect(model.score).toBe(scoreText);
    expect(model.scoreLabel).toBe(label);
    expect(model.copy).toBe(RESULT_COPY["ko-KR"][tier]);
    expect(model.rows).toHaveLength(total);
  });

  // 공유 글의 「n점」과 웹 주소의 ?r= 는 열 문제 판의 점수다. 작은 판의 맞힌 수를 거기 넣으면 1문제를 맞히고 「1점 — 너 젠지?」가 된다.
  it.each([
    [1, 1],
    [0, 1],
    [3, 3],
    [2, 3],
  ])("열 문제가 아닌 판(%i/%i)은 공유할 내용이 없다", (correct, total) => {
    expect(resultModel(finished(correct, total), WORDS, ORIGIN).share).toBeNull();
  });

  it("틀린 단어 열 개로 만든 복습 판도 열 문제라 공유할 수 있다", () => {
    const review: Progress = {
      roundId: "review",
      wordIds: WORDS.slice(2, 12).map((w) => w.id),
      answers: WORDS.slice(2, 12).map((w, i) => ({ wordId: w.id, choice: 1, correct: i < 4 })),
      startedAt: 0,
    };
    expect(resultModel(review, WORDS, ORIGIN).share).toEqual({
      title: "모래",
      text: `4점 — ${RESULT_COPY["ko-KR"][1]}`,
      url: "https://quiz.example.com/?r=4",
    });
  });
});
