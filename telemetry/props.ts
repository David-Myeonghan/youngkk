import type { Question } from "../quiz-core/question";
import { isNew } from "../quiz-core/round";
import type { Word } from "../quiz-core/types";
import type { Progress } from "../quiz-state/progress";
import { roundDay } from "../quiz-state/session";

// 웹과 앱이 같은 이벤트를 같은 속성으로 보내야 서버 통계에서 둘을 나란히 볼 수 있다. 그래서 속성 모양은 여기 한 곳에서만 만든다.

/** round_start. 새 말 수는 그 판에 든 단어 가운데 판을 시작한 날 기준으로 새 말인 것만 센다(복습 판도 같다). */
export function roundStartProps(progress: Progress, words: Word[], resumed: boolean): { size: number; newCount: number; resumed: boolean } {
  const day = roundDay(progress);
  const ids = new Set(progress.wordIds);
  const newCount = words.filter((w) => ids.has(w.id) && isNew(w, day)).length;
  return { size: progress.wordIds.length, newCount, resumed };
}

export interface AnsweredInput {
  progress: Progress;
  index: number;
  question: Question;
  word: Word;
  correct: boolean;
}

/** question_answered. */
export function answeredProps({ progress, index, question, word, correct }: AnsweredInput) {
  return {
    index,
    wordId: question.wordId,
    kind: question.kind,
    correct,
    isNew: isNew(word, roundDay(progress)),
    funny: question.hasFunnyWrong,
  };
}
