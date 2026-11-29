import { match } from "ts-pattern";
import type { Question } from "../../../quiz-core/question";
import type { Progress } from "../../../quiz-state/progress";

/** 답을 고른 뒤 정답을 보여 주고 단어 카드로 넘어가기까지의 시간. 웹의 REVEAL_MS 와 같다. */
export const REVEAL_MS = 650;

// 웹 단어 카드(web/src/activities/WordCard.tsx)와 같은 글.
export const CARD_COPY = { examples: "예문", origin: "유래", next: "다음", result: "결과 보기" } as const;

export type ChoiceState = "idle" | "correct" | "picked-wrong" | "muted";

export interface QuestionModel {
  ask: string;
  /** 하나를 고르면 더 고를 수 없다. */
  locked: boolean;
  choices: { text: string; state: ChoiceState; label: string }[];
  /** 고른 뒤 화면 읽기 프로그램에 읽어 줄 글. */
  announcement: string | null;
}

function stateOf(question: Question, picked: number | null, i: number): ChoiceState {
  if (picked === null) return "idle";
  if (i === question.answerIndex) return "correct";
  return i === picked ? "picked-wrong" : "muted";
}

export function questionModel(question: Question, picked: number | null): QuestionModel {
  const answerText = question.choices[question.answerIndex];
  return {
    ask: match(question.kind)
      .with("meaning", () => "이 말, 무슨 뜻일까요?")
      .with("word", () => "이 뜻, 무슨 말일까요?")
      .exhaustive(),
    locked: picked !== null,
    choices: question.choices.map((text, i) => {
      const state = stateOf(question, picked, i);
      const label = match(state)
        .with("correct", () => `${text}, 정답`)
        .with("picked-wrong", () => `${text}, 내 답`)
        .with("idle", "muted", () => text)
        .exhaustive();
      return { text, state, label };
    }),
    announcement: picked === null ? null : picked === question.answerIndex ? "맞았어요." : `아쉬워요. 정답은 ${answerText}.`,
  };
}

export type SegmentState = "done" | "current" | "todo";

export function segments(index: number, total: number): SegmentState[] {
  return Array.from({ length: total }, (_, i) => (i < index ? "done" : i === index ? "current" : "todo"));
}

/** 판 위쪽의 「4 / 10」과 화면 읽기용 글. */
export function position(index: number, total: number): { text: string; label: string } {
  return { text: `${index + 1} / ${total}`, label: `${total}문제 중 ${index + 1}번째` };
}

export interface CardModel {
  right: boolean;
  verdict: "맞았어요" | "아쉬워요";
  answerLine: string;
  /** 틀렸을 때만 고른 답을 보인다. */
  pickedLine: string | null;
  position: { text: string; label: string };
  next: { to: "Question"; index: number; label: string } | { to: "Result"; label: string };
}

export function cardModel(
  question: Question,
  record: Pick<Progress["answers"][number], "choice" | "correct">,
  index: number,
  total: number,
): CardModel {
  const picked = question.choices[record.choice];
  const last = index + 1 >= total;
  return {
    right: record.correct,
    verdict: record.correct ? "맞았어요" : "아쉬워요",
    answerLine: `정답: ${question.choices[question.answerIndex]}`,
    pickedLine: record.correct || picked === undefined ? null : `고른 답: ${picked}`,
    position: position(index, total),
    next: last ? { to: "Result", label: CARD_COPY.result } : { to: "Question", index: index + 1, label: CARD_COPY.next },
  };
}
