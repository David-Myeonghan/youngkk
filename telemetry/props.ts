import type { Question } from "../quiz-core/question";
import { isNew } from "../quiz-core/round";
import { armsText } from "../quiz-core/shareArms";
import type { Word } from "../quiz-core/types";
import { isForcedRound, type Progress, type RoundArm } from "../quiz-state/progress";
import { roundDay } from "../quiz-state/session";

// 웹과 앱이 같은 이벤트를 같은 속성으로 보내야 서버 통계에서 둘을 나란히 볼 수 있다. 그래서 속성 모양은 여기 한 곳에서만 만든다.

/** round_start. 새 말 수는 그 판에 든 단어 가운데 판을 시작한 날 기준으로 새 말인 것만 센다(복습 판도 같다). */
export function roundStartProps(progress: Progress, words: Word[], resumed: boolean): { size: number; newCount: number; resumed: boolean } {
  const day = roundDay(progress);
  const ids = new Set(progress.wordIds);
  const newCount = words.filter((w) => ids.has(w.id) && isNew(w, day)).length;
  return { size: progress.wordIds.length, newCount, resumed };
}

interface AnsweredInput {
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
    correct,
    isNew: isNew(word, roundDay(progress)),
    funny: question.hasFunnyWrong,
  };
}

/**
 * round_complete · share_done 에 싣는 실험 묶음. arms 글 하나에 실험을 모두 담는다("funny-wrong-2=on;share-label-1=quiz").
 * 실험 중에 만든 판이 아니면 빈 값. 테스트 도구로 고른 실험이 하나라도 있으면 forced: true(서버 통계에서 그 판이 통째로 빠진다).
 */
export function armProps(progress: Progress): { arms: string; forced?: true } | Record<string, never> {
  const arms = progress.arms ?? [];
  const text = armsText(arms);
  if (text === null) return {};
  return isForcedRound(progress) ? { arms: text, forced: true } : { arms: text };
}

/** experiment_exposure 로 보낼 실험 칸들(실험마다 한 건). props 모양 { exp, variant, forced? } 는 서버 노출 집계가 읽는 그대로다. */
export function exposures(progress: Progress): RoundArm[] {
  return progress.arms ?? [];
}
