import { describe, expect, it } from "vitest";
import type { Word } from "../../../quiz-core/types";
import { RESULT_COPY } from "../../../quiz-core/score";
import type { Progress } from "../../../quiz-state/progress";
import { resultModel } from "./resultModel";
import { CARD_IMAGE, CARD_LAYOUT, captureSize, resultCard } from "./resultCard";

const word = (i: number): Word => ({ id: `w${i}`, word: `단어${i}`, meaning: `뜻${i}`, examples: [], addedAt: "2026-01-01" });
const WORDS = Array.from({ length: 12 }, (_, i) => word(i));

const finished = (correctCount: number, total = 10): Progress => ({
  roundId: "r",
  wordIds: WORDS.slice(0, total).map((w) => w.id),
  answers: WORDS.slice(0, total).map((w, i) => ({ wordId: w.id, choice: 0, correct: i < correctCount })),
  startedAt: 0,
});

describe("resultCard", () => {
  it("열 문제 판: 점수 · 등급 문구 · 사이트 이름 (틀린 단어는 싣지 않는다)", () => {
    const card = resultCard(resultModel(finished(7), WORDS, "https://mwonmal.mydav.dev"));
    expect(card).toEqual({ score: "7 / 10", copy: RESULT_COPY["ko-KR"][3], site: "mwonmal.mydav.dev" });
  });

  it("다 맞힌 판과 다 틀린 판도 그 판의 점수와 문구다 (점수를 고정하면 잡힘)", () => {
    expect(resultCard(resultModel(finished(10), WORDS, "https://mwonmal.mydav.dev"))).toMatchObject({ score: "10 / 10", copy: RESULT_COPY["ko-KR"][4] });
    expect(resultCard(resultModel(finished(0), WORDS, "https://mwonmal.mydav.dev"))).toMatchObject({ score: "0 / 10", copy: RESULT_COPY["ko-KR"][0] });
  });

  it("작은 복습 판(열 문제 아님)은 공유가 없으니 카드도 없다", () => {
    expect(resultCard(resultModel(finished(2, 3), WORDS, "https://mwonmal.mydav.dev"))).toBeNull();
  });

  it("사이트 이름은 공유 주소의 호스트다. 스킴 · 경로 · ?r= 는 빼고 포트는 남긴다", () => {
    expect(resultCard(resultModel(finished(7), WORDS, "http://localhost:4183"))?.site).toBe("localhost:4183");
    expect(resultCard(resultModel(finished(7), WORDS, "https://quiz.example.com"))?.site).toBe("quiz.example.com");
  });
});

describe("카드 크기", () => {
  it("그림은 1080 x 1350(4:5) 한 크기, 그리는 틀도 같은 비율", () => {
    expect(CARD_IMAGE).toEqual({ width: 1080, height: 1350 });
    expect(CARD_LAYOUT.width / CARD_LAYOUT.height).toBe(CARD_IMAGE.width / CARD_IMAGE.height);
  });

  it("찍는 크기는 픽셀 1080 x 1350 을 기기 배율로 나눈 pt (iOS 는 pt 로 받아 배율을 곱한다)", () => {
    expect(captureSize(3)).toEqual({ width: 360, height: 450 });
    expect(captureSize(2)).toEqual({ width: 540, height: 675 });
  });
});
