import { isRecord } from "./guards";

export interface KeyValue {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
}

/** 이 판이 든 실험 칸. 반반(split) 실험 중에 만든 판에만 있다. forced 는 테스트 도구로 변형을 고른 기기다(통계에서 빠진다). */
export type RoundArm = {
  exp: string;
  variant: string;
  forced?: true;
};

/** 판을 만들 때 정하는 웃긴 오답 여부와 실험 칸. flag 쪽(chooseFunnyWrong)이 만들고 판 만들기(beginRound)가 받는다. */
export type RoundChoice = { funnyWrong: boolean; arm?: RoundArm };

export interface Progress {
  roundId: string;
  wordIds: string[];
  answers: { wordId: string; choice: number; correct: boolean }[];
  startedAt: number;
  /** 이 판에 웃긴 오답을 섞는지. 판을 만들 때 정해 같이 저장한다 — 이어 풀기 · 다시 켜기에도 보기가 안 바뀐다. 없으면(옛 판) 섞는다. */
  funnyWrong?: boolean;
  arm?: RoundArm;
}

export const PROGRESS_KEY = "yk.progress.v1";
const MAX_AGE_MS = 6 * 3_600_000;
const MAX_FUTURE_MS = 5 * 60_000;

const isId = (v: unknown): v is string => typeof v === "string" && v.length > 0;

/** 실험 이름 · 변형 이름의 꼴(서버 flag 이름 + -숫자, 변형 이름). 사용 기록 속성(글 200자, @ 없음)에 그대로 실린다. */
export const ARM_NAME = /^[a-z0-9][a-z0-9-]{0,63}$/;

function toArm(raw: unknown): RoundArm | null {
  if (!isRecord(raw)) return null;
  const { exp, variant, forced } = raw;
  if (typeof exp !== "string" || !ARM_NAME.test(exp) || typeof variant !== "string" || !ARM_NAME.test(variant)) return null;
  if (forced !== undefined && forced !== true) return null;
  return forced === true ? { exp, variant, forced } : { exp, variant };
}

function toProgress(raw: unknown): Progress | null {
  if (!isRecord(raw)) return null;
  const { roundId, wordIds, answers, startedAt, funnyWrong, arm } = raw;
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
  const parsedArm = arm === undefined ? undefined : toArm(arm);
  if (parsedArm === null) return null;
  return {
    roundId, wordIds: [...wordIds], answers: parsed, startedAt,
    ...(funnyWrong === undefined ? {} : { funnyWrong }),
    ...(parsedArm === undefined ? {} : { arm: parsedArm }),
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
