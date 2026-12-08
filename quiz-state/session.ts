import { makeQuestion, type Question } from "../quiz-core/question";
import { seededRng, shuffled } from "../quiz-core/rng";
import { pickRound, ROUND_SIZE } from "../quiz-core/round";
import type { Word } from "../quiz-core/types";
import type { Progress } from "./progress";
import { localDate } from "./today";

export function startRound(
  words: Word[],
  opts: { today: string; roundId: string; now?: number; solvedAt?: ReadonlyMap<string, number> },
): Progress {
  const picked = pickRound(words, { today: opts.today, rng: seededRng(opts.roundId), solvedAt: opts.solvedAt });
  return { roundId: opts.roundId, wordIds: picked.map((w) => w.id), answers: [], startedAt: opts.now ?? Date.now() };
}

/**
 * 부르는 쪽이 고른 단어(예: 틀린 단어 복습)로 판을 만든다. 새 단어 몫을 채우는 pickRound 를 거치지 않는다.
 * 순서는 roundId 로 섞어서 이어 풀어도 같다. 아이디가 단어 목록에 있는지는 부르는 쪽이 거른다.
 */
export function startRoundFrom(wordIds: string[], opts: { roundId: string; now?: number }): Progress {
  const unique = [...new Set(wordIds)];
  if (unique.length === 0) throw new Error("판을 만들 단어가 없어요.");
  const picked = shuffled(unique, seededRng(opts.roundId)).slice(0, ROUND_SIZE);
  return { roundId: opts.roundId, wordIds: picked, answers: [], startedAt: opts.now ?? Date.now() };
}

export function questionAt(
  progress: Progress,
  words: Word[],
  index: number,
  opts: { funnyWrong: boolean },
): Question | null {
  if (!Number.isInteger(index) || index < 0 || index >= progress.wordIds.length) return null;
  const target = words.find((w) => w.id === progress.wordIds[index]);
  if (!target) return null;
  // 보기를 고르고 섞는 무작위 값은 「판 id:번호」로 시드한 rng 에서만 나온다. 그래서 저장했다가 이어 풀어도 같은 문제가 나온다.
  const rng = seededRng(`${progress.roundId}:${index}`);
  return makeQuestion(target, words, { rng, funnyWrong: opts.funnyWrong });
}

export function answer(progress: Progress, index: number, choice: number, correct: boolean): Progress {
  if (index !== progress.answers.length || index >= progress.wordIds.length) return progress;
  const wordId = progress.wordIds[index]!;
  return { ...progress, answers: [...progress.answers, { wordId, choice, correct }] };
}

/** 판을 시작한 날. 시작한 뒤 "오늘"이 필요하면 이것을 쓴다. */
export function roundDay(progress: Progress): string {
  return localDate(new Date(progress.startedAt));
}

export function isFinished(progress: Progress): boolean {
  return progress.answers.length >= progress.wordIds.length;
}

export function parseIndex(raw: string | undefined): number | null {
  if (raw === undefined || !/^(0|[1-9]\d{0,5})$/.test(raw)) return null;
  return Number(raw);
}

export type QuizScreen = "Question" | "WordCard" | "Result";

export type Route =
  | { kind: "show" }
  | { kind: "home" }
  | { kind: "go"; to: "Question"; index: number }
  | { kind: "go"; to: "Result" };

export function routeFor(progress: Progress | null, screen: QuizScreen, index: number | null): Route {
  if (progress === null) return { kind: "home" };
  const next = progress.answers.length;
  const onward: Route = isFinished(progress) ? { kind: "go", to: "Result" } : { kind: "go", to: "Question", index: next };
  if (screen === "Result") return isFinished(progress) ? { kind: "show" } : onward;
  if (screen === "WordCard") return index !== null && index < next ? { kind: "show" } : onward;
  return index === next && !isFinished(progress) ? { kind: "show" } : onward;
}
