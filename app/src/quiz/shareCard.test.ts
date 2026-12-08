import { describe, expect, it } from "vitest";
import type { Word } from "../../../quiz-core/types";
import { RESULT_COPY } from "../../../quiz-core/score";
import type { Progress } from "../../../quiz-state/progress";
import { resultModel } from "./resultModel";
import { CARD_IMAGE, CARD_LAYOUT, captureSize, resultCard, wordCard } from "./shareCard";

const word = (i: number): Word => ({ id: `w${i}`, word: `단어${i}`, meaning: `뜻${i}`, examples: [], addedAt: "2026-01-01" });
const WORDS = Array.from({ length: 12 }, (_, i) => word(i));

const finished = (correctCount: number, total = 10): Progress => ({
  roundId: "r",
  wordIds: WORDS.slice(0, total).map((w) => w.id),
  answers: WORDS.slice(0, total).map((w, i) => ({ wordId: w.id, choice: 0, correct: i < correctCount })),
  startedAt: 0,
});

describe("resultCard", () => {
  it("열 문제 판: 점수 · 등급 문구 · 푼 단어(푼 순서, 단어만) · 사이트 이름", () => {
    const card = resultCard(resultModel(finished(7), WORDS, "https://mwonmal.mydav.dev"));
    expect(card).toEqual({
      score: "7 / 10",
      copy: RESULT_COPY["ko-KR"][3],
      words: ["단어0", "단어1", "단어2", "단어3", "단어4", "단어5", "단어6", "단어7", "단어8", "단어9"],
      site: "mwonmal.mydav.dev",
    });
  });

  it("푼 단어에는 뜻 · 맞힘 여부를 싣지 않는다(받는 사람에게 답을 미리 보이지 않으려고)", () => {
    const card = resultCard(resultModel(finished(7), WORDS, "https://mwonmal.mydav.dev"));
    const text = JSON.stringify(card);
    expect(text).not.toMatch(/뜻\d/);
    expect(text).not.toMatch(/맞힘|틀림|✓|✕/);
  });

  it("목록에서 빠진 단어는 결과 줄처럼 카드에서도 빠진다", () => {
    const card = resultCard(resultModel(finished(7), WORDS.filter((w) => w.id !== "w3"), "https://mwonmal.mydav.dev"));
    expect(card?.words).toHaveLength(9);
    expect(card?.words).not.toContain("단어3");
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

describe("wordCard", () => {
  const gatsaeng: Word = {
    id: "gatsaeng",
    word: "갓생",
    meaning: "부지런하고 알차게 사는 삶",
    examples: ["올해는 갓생 살기로 했어", "아침 6시 기상, 갓생 중"],
    addedAt: "2026-01-01",
  };

  it("단어 · 뜻 · 첫 예문 · 사이트 이름(공유 주소의 호스트)", () => {
    expect(wordCard(gatsaeng, "https://mwonmal.mydav.dev")).toEqual({
      word: "갓생",
      meaning: "부지런하고 알차게 사는 삶",
      example: "올해는 갓생 살기로 했어",
      site: "mwonmal.mydav.dev",
    });
  });

  it("예문이 없으면 example 은 null (빈 말풍선을 그리지 않는다)", () => {
    expect(wordCard({ ...gatsaeng, examples: [] }, "https://mwonmal.mydav.dev").example).toBeNull();
  });

  it("사이트 이름은 포트를 남기고 경로(/w/<아이디>)는 뺀다", () => {
    expect(wordCard(gatsaeng, "http://localhost:4183").site).toBe("localhost:4183");
  });
});
