import type { Question } from "../../../quiz-core/question";
import { score } from "../../../quiz-core/score";
import type { Word } from "../../../quiz-core/types";
import { isRoundCompleted, markRoundCompleted } from "../../../quiz-state/completed";
import { newRoundId } from "../../../quiz-state/ids";
import { clearProgress, loadProgress, saveProgress, type KeyValue, type Progress, type RoundArm } from "../../../quiz-state/progress";
import { answer, isFinished, questionAt, startRound, startRoundFrom } from "../../../quiz-state/session";
import { localDate } from "../../../quiz-state/today";
import { loadHistory, recordAnswer, recordRoundDone, solvedAt } from "../history/history";

/** 판을 만들 때 정하는 웃긴 오답 여부와 실험 칸(app/src/flags/funnyWrong.ts 의 chooseFunnyWrong). */
export type RoundChoice = { funnyWrong: boolean; arm?: RoundArm };

/** flag 를 모를 때의 판: 웃긴 오답을 섞고 실험 칸이 없다(모두 A). */
export const DEFAULT_CHOICE: RoundChoice = { funnyWrong: true };

const withChoice = (progress: Progress, choice: RoundChoice): Progress =>
  choice.arm === undefined ? { ...progress, funnyWrong: choice.funnyWrong } : { ...progress, funnyWrong: choice.funnyWrong, arm: choice.arm };

/**
 * 홈에서 본 저장된 판. resume 은 덜 푼 판, result 는 다 풀었지만 결과 화면을 아직 못 본 판
 * (마지막 카드에서 닫았거나 앱이 꺼졌다) — 홈이 결과로 보내 결과와 푼 판 수를 적게 한다. 저장된 판이 6시간을 넘겨 버려지면 이 판도 같이 사라진다.
 */
export type RoundState = { kind: "none" } | { kind: "resume"; progress: Progress } | { kind: "result"; progress: Progress };

export type ResumeCheck = RoundState | { kind: "words-changed" };

/**
 * 새 판. 마지막에 맞힌 단어는 빼고 틀린 단어 · 안 푼 단어에서 고른다(모자라면 오래전에 맞힌 것부터 채운다).
 * choice(웃긴 오답 · 실험 칸)는 판에 같이 저장한다 — 판 도중에 flag 가 바뀌어도 이 판의 보기는 그대로다.
 */
export function beginRound(store: KeyValue, words: Word[], now: number, choice: RoundChoice = DEFAULT_CHOICE): Progress {
  const progress = withChoice(startRound(words, {
    today: localDate(new Date(now)),
    roundId: newRoundId(),
    now,
    solvedAt: solvedAt(loadHistory(store)),
  }), choice);
  saveProgress(store, progress);
  return progress;
}

export function beginReview(store: KeyValue, wordIds: string[], now: number, choice: RoundChoice = DEFAULT_CHOICE): Progress {
  const progress = withChoice(startRoundFrom(wordIds, { roundId: newRoundId(), now }), choice);
  saveProgress(store, progress);
  return progress;
}

/** 메모리에 든 판이 홈에서 무엇인지. 결과까지 본 판(완주가 적힌 판)은 none 이다. */
export function roundState(store: KeyValue, progress: Progress | null): RoundState {
  if (progress === null) return { kind: "none" };
  if (!isFinished(progress)) return { kind: "resume", progress };
  return isRoundCompleted(store, progress.roundId) ? { kind: "none" } : { kind: "result", progress };
}

/**
 * 저장소의 판을 홈에서 무엇으로 보일지. 6시간 지난 판은 none 이다(지우지 않는다 — 다음 새 판이 덮는다).
 * 판의 단어가 지금 목록에 하나라도 없으면 지우고 words-changed 를 준다: 이미 푼 문제의 단어도 결과 화면의
 * 단어 목록에 필요하고, 남은 문제의 단어가 없으면 그 문제를 만들 수 없다.
 */
export function checkResume(store: KeyValue, words: Word[], now: number): ResumeCheck {
  const progress = loadProgress(store, now);
  if (progress === null) return { kind: "none" };
  const ids = new Set(words.map((w) => w.id));
  if (!progress.wordIds.every((id) => ids.has(id))) {
    clearProgress(store);
    return { kind: "words-changed" };
  }
  return roundState(store, progress);
}

/** 문제를 만드는 곳은 모두 여기를 거친다. 웃긴 오답은 판에 적힌 값을 따르고, 옛 판(값 없음)은 섞는다. */
export function questionFor(progress: Progress, words: Word[], index: number): Question | null {
  return questionAt(progress, words, index, { funnyWrong: progress.funnyWrong ?? true });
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

/**
 * 결과 화면에 들어올 때 부른다. 판의 완주를 적고, 처음이면 푼 판 수 · 끝낸 날(now 의 기기 날짜) · 최고 점수를 적는다.
 * 화면의 점수는 resultModel 이 계산한다. 같은 판을 다시 보면 firstTime 이 false 이고 아무것도 다시 적지 않는다.
 */
export function finish(store: KeyValue, progress: Progress, now: number): { firstTime: boolean } {
  const firstTime = markRoundCompleted(store, progress.roundId);
  if (firstTime) recordRoundDone(store, { ...score(progress.answers), today: localDate(new Date(now)) });
  return { firstTime };
}
