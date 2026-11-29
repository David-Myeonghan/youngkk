import type { Question } from "../../../quiz-core/question";
import { resultTier, score } from "../../../quiz-core/score";
import type { Word } from "../../../quiz-core/types";
import { markRoundCompleted } from "../../../quiz-state/completed";
import { newRoundId } from "../../../quiz-state/ids";
import { clearProgress, loadProgress, saveProgress, type KeyValue, type Progress } from "../../../quiz-state/progress";
import { answer, isFinished, questionAt, startRound, startRoundFrom } from "../../../quiz-state/session";
import { localDate } from "../../../quiz-state/today";
import { recordAnswer, recordRoundDone } from "../history/history";

/** 앱에는 실험 배정이 없어서 웃긴 오답을 늘 켠다. 문제를 만드는 곳은 모두 questionFor 를 거친다. */
export const FUNNY_WRONG = true;

export type ResumeCheck = { kind: "none" } | { kind: "resume"; progress: Progress } | { kind: "words-changed" };

export function beginRound(store: KeyValue, words: Word[], now: number): Progress {
  const progress = startRound(words, { today: localDate(new Date(now)), roundId: newRoundId(), now });
  saveProgress(store, progress);
  return progress;
}

export function beginReview(store: KeyValue, wordIds: string[], now: number): Progress {
  const progress = startRoundFrom(wordIds, { roundId: newRoundId(), now });
  saveProgress(store, progress);
  return progress;
}

/**
 * 저장된 판을 이어 풀 수 있는지. 끝난 판과 6시간 지난 판은 none 이다(지우지 않는다 — 다음 새 판이 덮는다).
 * 판의 단어가 지금 목록에 하나라도 없으면 지우고 words-changed 를 준다: 이미 푼 문제의 단어도 결과 화면의
 * 단어 목록에 필요하고, 남은 문제의 단어가 없으면 그 문제를 만들 수 없다.
 */
export function checkResume(store: KeyValue, words: Word[], now: number): ResumeCheck {
  const progress = loadProgress(store, now);
  if (progress === null || isFinished(progress)) return { kind: "none" };
  const ids = new Set(words.map((w) => w.id));
  if (!progress.wordIds.every((id) => ids.has(id))) {
    clearProgress(store);
    return { kind: "words-changed" };
  }
  return { kind: "resume", progress };
}

export function resumable(store: KeyValue, words: Word[], now: number): Progress | null {
  const check = checkResume(store, words, now);
  return check.kind === "resume" ? check.progress : null;
}

export function questionFor(progress: Progress, words: Word[], index: number): Question | null {
  return questionAt(progress, words, index, { funnyWrong: FUNNY_WRONG });
}

/**
 * 답을 판과 단어 기록에 남긴다. 이미 답한 번호(두 번 누름)면 판을 그대로 돌려주고 아무것도 적지 않는다.
 * 문제를 만들 수 없는 번호는 화면이 먼저 questionFor 로 걸러야 하는 상태라 던진다.
 */
export function pick(
  store: KeyValue,
  progress: Progress,
  words: Word[],
  index: number,
  choice: number,
  now: number,
): { progress: Progress; correct: boolean; question: Question } {
  const question = questionFor(progress, words, index);
  if (question === null) throw new Error(`문제를 만들 수 없는 번호예요: ${index}`);
  const correct = choice === question.answerIndex;
  const next = answer(progress, index, choice, correct);
  if (next === progress) return { progress, correct, question };
  saveProgress(store, next);
  recordAnswer(store, question.wordId, correct, now);
  return { progress: next, correct, question };
}

/** 결과 화면에 들어올 때 부른다. 같은 판을 다시 보면 firstTime 이 false 이고 푼 판 수는 그대로다. */
export function finish(store: KeyValue, progress: Progress): { correct: number; total: number; tier: 0 | 1 | 2 | 3 | 4; firstTime: boolean } {
  const { correct, total } = score(progress.answers);
  const firstTime = markRoundCompleted(store, progress.roundId);
  if (firstTime) recordRoundDone(store);
  return { correct, total, tier: resultTier(correct, total), firstTime };
}
