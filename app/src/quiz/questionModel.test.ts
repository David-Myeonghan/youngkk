import { describe, expect, it } from "vitest";
import type { Question } from "../../../quiz-core/question";
import { CARD_COPY, REVEAL_MS, cardModel, position, questionModel, segments } from "./questionModel";

const question = (over: Partial<Question> = {}): Question => ({
  wordId: "w1",
  kind: "meaning",
  prompt: "알잘딱깔센",
  choices: ["가", "나", "다", "라"],
  answerIndex: 2,
  hasFunnyWrong: false,
  ...over,
});

describe("questionModel", () => {
  it("묻는 글은 문제 종류를 따른다 (웹과 같은 글)", () => {
    expect(questionModel(question({ kind: "meaning" }), null).ask).toBe("이 말, 무슨 뜻일까요?");
    expect(questionModel(question({ kind: "word" }), null).ask).toBe("이 뜻, 무슨 말일까요?");
  });

  it("고르기 전에는 모두 idle 이고 읽어 줄 글이 없다", () => {
    const model = questionModel(question(), null);
    expect(model.locked).toBe(false);
    expect(model.choices.map((c) => c.state)).toEqual(["idle", "idle", "idle", "idle"]);
    expect(model.choices.map((c) => c.label)).toEqual(["가", "나", "다", "라"]);
    expect(model.announcement).toBeNull();
  });

  it("맞히면 고른 것이 correct, 나머지는 muted", () => {
    const model = questionModel(question(), 2);
    expect(model.locked).toBe(true);
    expect(model.choices.map((c) => c.state)).toEqual(["muted", "muted", "correct", "muted"]);
    expect(model.choices[2]?.label).toBe("다, 정답");
    expect(model.announcement).toBe("맞았어요.");
  });

  it("틀리면 정답은 correct, 고른 것은 picked-wrong", () => {
    const model = questionModel(question(), 0);
    expect(model.choices.map((c) => c.state)).toEqual(["picked-wrong", "muted", "correct", "muted"]);
    expect(model.choices[0]?.label).toBe("가, 내 답");
    expect(model.choices[2]?.label).toBe("다, 정답");
    expect(model.announcement).toBe("아쉬워요. 정답은 다.");
  });

  it("단어 카드로 넘어가기 전 기다림은 웹과 같은 650ms", () => {
    expect(REVEAL_MS).toBe(650);
  });
});

describe("segments", () => {
  it("지난 것 done, 지금 current, 남은 것 todo", () => {
    expect(segments(2, 5)).toEqual(["done", "done", "current", "todo", "todo"]);
  });
});

describe("cardModel", () => {
  it("웹과 같은 글", () => {
    expect(CARD_COPY).toEqual({ examples: "예문", origin: "유래", next: "다음", result: "결과 보기" });
  });

  it("맞혔으면 「맞았어요」와 정답, 고른 답 줄은 없다", () => {
    const model = cardModel(question(), { choice: 2, correct: true }, 0, 10);
    expect(model).toMatchObject({ right: true, verdict: "맞았어요", answerLine: "정답: 다", pickedLine: null });
  });

  it("틀렸으면 「아쉬워요」와 고른 답", () => {
    const model = cardModel(question(), { choice: 1, correct: false }, 0, 10);
    expect(model).toMatchObject({ right: false, verdict: "아쉬워요", answerLine: "정답: 다", pickedLine: "고른 답: 나" });
  });

  it("마지막 문제가 아니면 「다음」으로 다음 문제", () => {
    expect(cardModel(question(), { choice: 2, correct: true }, 3, 10).next).toEqual({ to: "Question", index: 4, label: "다음" });
  });

  it("마지막 문제면 「결과 보기」로 결과", () => {
    expect(cardModel(question(), { choice: 2, correct: true }, 9, 10).next).toEqual({ to: "Result", label: "결과 보기" });
  });

  it("단어 카드의 위치 글", () => {
    expect(cardModel(question(), { choice: 2, correct: true }, 3, 10).position).toEqual({ text: "4 / 10", label: "10문제 중 4번째" });
  });
});

describe("작은 판 (틀린 단어 다시 풀기)", () => {
  it("한 문제 판: 「1 / 1」, 막대 하나, 카드의 다음은 결과", () => {
    expect(position(0, 1)).toEqual({ text: "1 / 1", label: "1문제 중 1번째" });
    expect(segments(0, 1)).toEqual(["current"]);
    expect(cardModel(question(), { choice: 2, correct: true }, 0, 1).next).toEqual({ to: "Result", label: CARD_COPY.result });
  });

  it("세 문제 판: 둘째 카드의 다음은 셋째 문제, 셋째 카드의 다음은 결과", () => {
    expect(segments(1, 3)).toEqual(["done", "current", "todo"]);
    expect(position(2, 3).text).toBe("3 / 3");
    expect(cardModel(question(), { choice: 0, correct: false }, 1, 3).next).toEqual({ to: "Question", index: 2, label: CARD_COPY.next });
    expect(cardModel(question(), { choice: 0, correct: false }, 2, 3).next).toEqual({ to: "Result", label: CARD_COPY.result });
  });
});
