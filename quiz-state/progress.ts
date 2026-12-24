import { ARM_NAME, type ShareArm } from "../quiz-core/shareArms";
import { isRecord } from "./guards";

export interface KeyValue {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
}

/** 이 판이 든 실험 칸. 반반(split) 실험 중에 만든 판에만 있다. forced 는 테스트 도구로 변형을 고른 기기다(통계에서 빠진다). */
export type RoundArm = ShareArm & { forced?: true };

/** 결과 화면 공유 버튼 글의 변형(share-label flag). share = 「공유하기」, quiz = 「친구한테 문제 내기」. */
export type ShareLabel = "share" | "quiz";
/** 결과 화면 등급 문구의 변형(result-copy flag). now = 지금 문구, new = 새 문구. */
export type ResultCopy = "now" | "new";

/**
 * 판을 만들 때 정하는 화면 값과 실험 칸. flag 쪽(chooseRound)이 만들고 판 만들기(beginRound)가 받는다.
 * arms 는 반반(split) 실험마다 하나. 실험이 없으면 빈 배열.
 */
export type RoundChoice = { funnyWrong: boolean; shareLabel: ShareLabel; resultCopy: ResultCopy; arms: RoundArm[] };

/** 한 판에 실을 수 있는 실험 칸 수. 이보다 많은 저장 값은 깨진 것으로 본다. */
const MAX_ARMS = 8;

export interface Progress {
  roundId: string;
  wordIds: string[];
  answers: { wordId: string; choice: number; correct: boolean }[];
  startedAt: number;
  /** 이 판에 웃긴 오답을 섞는지. 판을 만들 때 정해 같이 저장한다 — 이어 풀기 · 다시 켜기에도 보기가 안 바뀐다. 없으면(옛 판) 섞는다. */
  funnyWrong?: boolean;
  /** 결과 화면 공유 버튼 글. 없으면(옛 판) share. */
  shareLabel?: ShareLabel;
  /** 결과 화면 등급 문구. 없으면(옛 판) now. */
  resultCopy?: ResultCopy;
  /** 이 판이 든 실험 칸들. 반반 실험 중에 만든 판에만 있다. 옛 판의 arm 하나는 읽을 때 [arm] 으로 바꾼다. */
  arms?: RoundArm[];
}

/**
 * 테스트 도구로 강제한 판인가. 강제한 판은 실험 칸 전부에 forced 가 붙는다(app/src/flags/experiments.ts 의 chooseRound).
 * 완주 · 공유 기록의 forced(telemetry/props.ts)와 공유 주소의 x= 생략(app/src/quiz/resultModel.ts)이 이 하나로 판정한다.
 */
export const isForcedRound = (progress: Progress): boolean => (progress.arms ?? []).some((a) => a.forced === true);

export const PROGRESS_KEY = "yk.progress.v1";
const MAX_AGE_MS = 6 * 3_600_000;
const MAX_FUTURE_MS = 5 * 60_000;

const isId = (v: unknown): v is string => typeof v === "string" && v.length > 0;

export { ARM_NAME };

function toArm(raw: unknown): RoundArm | null {
  if (!isRecord(raw)) return null;
  const { exp, variant, forced } = raw;
  if (typeof exp !== "string" || !ARM_NAME.test(exp) || typeof variant !== "string" || !ARM_NAME.test(variant)) return null;
  if (forced !== undefined && forced !== true) return null;
  return forced === true ? { exp, variant, forced } : { exp, variant };
}

/** 저장된 실험 칸. arms 배열이 먼저, 없으면 옛 판의 arm 하나. 하나라도 꼴이 틀리면 null(판 전체를 버린다). */
function toArms(arms: unknown, arm: unknown): RoundArm[] | undefined | null {
  if (arms !== undefined) {
    if (!Array.isArray(arms) || arms.length > MAX_ARMS) return null;
    const parsed = arms.map(toArm);
    return parsed.every((a): a is RoundArm => a !== null) ? parsed : null;
  }
  if (arm === undefined) return undefined;
  const one = toArm(arm);
  return one === null ? null : [one];
}

function toProgress(raw: unknown): Progress | null {
  if (!isRecord(raw)) return null;
  const { roundId, wordIds, answers, startedAt, funnyWrong, shareLabel, resultCopy, arms, arm } = raw;
  if (!isId(roundId)) return null;
  if (typeof startedAt !== "number" || !Number.isFinite(startedAt)) return null;
  if (!Array.isArray(wordIds) || wordIds.length === 0 || !wordIds.every(isId)) return null;
  if (!Array.isArray(answers) || answers.length > wordIds.length) return null;
  const parsed: Progress["answers"] = [];
  for (const [i, a] of answers.entries()) {
    if (!isRecord(a) || a.wordId !== wordIds[i]) return null;
    if (typeof a.choice !== "number" || !Number.isInteger(a.choice) || a.choice < 0) return null;
    if (typeof a.correct !== "boolean") return null;
    parsed.push({ wordId: a.wordId, choice: a.choice, correct: a.correct });
  }
  if (funnyWrong !== undefined && typeof funnyWrong !== "boolean") return null;
  if (shareLabel !== undefined && shareLabel !== "share" && shareLabel !== "quiz") return null;
  if (resultCopy !== undefined && resultCopy !== "now" && resultCopy !== "new") return null;
  const parsedArms = toArms(arms, arm);
  if (parsedArms === null) return null;
  return {
    roundId, wordIds: [...wordIds], answers: parsed, startedAt,
    ...(funnyWrong === undefined ? {} : { funnyWrong }),
    ...(shareLabel === undefined ? {} : { shareLabel }),
    ...(resultCopy === undefined ? {} : { resultCopy }),
    ...(parsedArms === undefined || parsedArms.length === 0 ? {} : { arms: parsedArms }),
  };
}

export function saveProgress(store: KeyValue, p: Progress): void {
  try {
    store.set(PROGRESS_KEY, JSON.stringify(p));
  } catch {
    // 저장 실패는 이어 풀기만 잃는다
  }
}

export function loadProgress(store: KeyValue, now: number): Progress | null {
  let text: string | null;
  try {
    text = store.get(PROGRESS_KEY);
  } catch {
    return null;
  }
  if (text === null) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  const p = toProgress(raw);
  if (p === null || now - p.startedAt > MAX_AGE_MS || p.startedAt - now > MAX_FUTURE_MS) return null;
  return p;
}

export function clearProgress(store: KeyValue): void {
  try {
    store.remove(PROGRESS_KEY);
  } catch {
    // 지우기 실패도 화면을 막지 않는다
  }
}
