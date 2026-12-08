import { ROUND_SIZE, utcDay } from "../../../quiz-core/round";
import type { Word } from "../../../quiz-core/types";
import type { KeyValue } from "../../../quiz-state/progress";
import { isRecord } from "../../../quiz-state/guards";

export const HISTORY_KEY = "yk.history.v1";

export interface WordRecord {
  last: "correct" | "wrong";
  at: number;
  favorite: boolean;
}

export interface History {
  rounds: number;
  words: Record<string, WordRecord>;
  /** 열 문제 판에서 가장 많이 맞힌 수. 이 필드가 생기기 전의 기록에는 없고, 없으면 0으로 본다. */
  best?: number;
  /**
   * 판을 끝낸 기기 현지 날짜(YYYY-MM-DD). 중복 없이 날짜 순이다. 맨 끝에 하루씩 이어진 구간은 전부, 그 앞은 MAX_DAYS 개까지만 둔다.
   * 없으면 빈 목록으로 본다.
   */
  days?: string[];
}

/**
 * 맨 끝 구간 앞에 남기는 날짜 수. 그 앞쪽 날짜는 연속으로 푼 날 계산에 쓰이지 않는다(끊겨 있다).
 * 맨 끝 구간은 자르지 않는다. 자르면 연속으로 푼 날이 이 수에서 멈춘다.
 */
export const MAX_DAYS = 60;

/** 날짜 모양인 것만, 중복 없이, 날짜 순으로. 맨 끝에 하루씩 이어진 구간은 전부, 그 앞은 최근 MAX_DAYS 개. */
function tidyDays(days: readonly string[]): string[] {
  // 날짜마다 한 번만 읽어 글자와 날 번호를 짝으로 든다. 날짜 모양이 아닌 것은 여기서 빠진다.
  const parsed = [...new Set(days)]
    .flatMap((d) => {
      const n = utcDay(d);
      return n === null ? [] : [{ d, n }];
    })
    .sort((a, b) => a.n - b.n);
  // 맨 끝 구간의 첫 번째 칸. 앞 칸이 바로 전날이면 구간을 한 칸 넓힌다.
  let runStart = parsed.length - 1;
  while (runStart > 0 && parsed[runStart - 1].n === parsed[runStart].n - 1) runStart--;
  const kept = runStart <= 0 ? parsed : [...parsed.slice(Math.max(0, runStart - MAX_DAYS), runStart), ...parsed.slice(runStart)];
  return kept.map(({ d }) => d);
}

const isBest = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= ROUND_SIZE;

const empty = (): History => ({ rounds: 0, words: {} });

function toRecord(raw: unknown): WordRecord | null {
  if (!isRecord(raw)) return null;
  const { last, at, favorite } = raw;
  if (last !== "correct" && last !== "wrong") return null;
  if (typeof at !== "number" || !Number.isFinite(at)) return null;
  if (typeof favorite !== "boolean") return null;
  return { last, at, favorite };
}

/** 단어 하나의 기록. 아이디가 "constructor" · "__proto__" 같아도 Object 의 것을 기록으로 읽지 않는다. */
export const recordOf = (history: History, wordId: string): WordRecord | undefined =>
  Object.hasOwn(history.words, wordId) ? history.words[wordId] : undefined;

// 계산된 키로 펼쳐 만든다. 대입(words[id] = …)은 "__proto__" 에서 원형을 바꾼다.
const withRecord = (history: History, wordId: string, record: WordRecord): History => ({
  ...history,
  words: { ...history.words, [wordId]: record },
});

function save(store: KeyValue, history: History): History {
  try {
    store.set(HISTORY_KEY, JSON.stringify(history));
  } catch {
    // 저장 실패는 이번 기록만 잃는다. 푸는 흐름은 막지 않는다.
  }
  return history;
}

/** 깨졌으면 빈 기록. 모양이 틀린 단어 기록은 그것만 버린다. */
export function loadHistory(store: KeyValue): History {
  let raw: unknown;
  try {
    const text = store.get(HISTORY_KEY);
    if (text === null) return empty();
    raw = JSON.parse(text);
  } catch {
    return empty();
  }
  if (!isRecord(raw) || !isRecord(raw.words)) return empty();
  const { rounds } = raw;
  if (typeof rounds !== "number" || !Number.isInteger(rounds) || rounds < 0) return empty();
  let history: History = { rounds, words: {} };
  // 최고 점수 · 날짜는 모양이 틀리면 그것만 버린다. 없는 옛 기록에는 필드를 만들지 않는다.
  if (isBest(raw.best)) history.best = raw.best;
  if (Array.isArray(raw.days)) history.days = tidyDays(raw.days.filter((d): d is string => typeof d === "string"));
  for (const [wordId, value] of Object.entries(raw.words)) {
    const record = toRecord(value);
    if (record !== null) history = withRecord(history, wordId, record);
  }
  return history;
}

/** 같은 단어를 다시 풀면 마지막 결과로 덮는다. 즐겨찾기는 그대로 둔다. */
export function recordAnswer(store: KeyValue, wordId: string, correct: boolean, now: number): History {
  const history = loadHistory(store);
  const favorite = recordOf(history, wordId)?.favorite ?? false;
  return save(store, withRecord(history, wordId, { last: correct ? "correct" : "wrong", at: now, favorite }));
}

/**
 * 판을 끝냈을 때 부른다. 판 수를 하나 올리고, 끝낸 날(today, 기기 현지 날짜)을 적는다.
 * 최고 점수는 열 문제 판일 때만 바꾼다. 작은 복습 판의 「3 / 3」은 열 문제 판의 점수와 견줄 수 없다.
 */
export function recordRoundDone(store: KeyValue, done: { correct: number; total: number; today: string }): History {
  const history = loadHistory(store);
  const best = done.total === ROUND_SIZE ? Math.max(history.best ?? 0, done.correct) : history.best;
  return save(store, {
    ...history,
    rounds: history.rounds + 1,
    ...(best === undefined ? {} : { best }),
    days: tidyDays([...(history.days ?? []), done.today]),
  });
}

/** 연속으로 푼 날. 오늘 풀었으면 오늘부터, 아직 안 풀었으면 어제부터 거꾸로 이어진 날 수. 어제도 없으면 0. */
export function streak(days: readonly string[], today: string): number {
  const end = utcDay(today);
  if (end === null) return 0;
  const solved = new Set(days.map(utcDay));
  let day = solved.has(end) ? end : end - 1;
  let count = 0;
  while (solved.has(day)) {
    count++;
    day--;
  }
  return count;
}

/** 풀어 본 단어만 즐겨찾기할 수 있다. 기록이 없으면 그대로 돌려준다(마지막 결과 없이 기록을 만들지 않는다). */
export function toggleFavorite(store: KeyValue, wordId: string): History {
  const history = loadHistory(store);
  const record = recordOf(history, wordId);
  if (record === undefined) return history;
  return save(store, withRecord(history, wordId, { ...record, favorite: !record.favorite }));
}

/** 마지막에 맞힌 단어의 아이디 → 맞힌 때. 새 판은 이 단어들을 빼고 고른다(pickRound 의 solvedAt). */
export function solvedAt(history: History): Map<string, number> {
  return new Map(Object.entries(history.words).flatMap(([id, r]) => (r.last === "correct" ? [[id, r.at] as const] : [])));
}

/** 마지막에 틀린 단어. 지금 단어 목록에 있는 것만, 목록 순서로. */
export function wrongWordIds(history: History, words: Word[]): string[] {
  return words.filter((w) => recordOf(history, w.id)?.last === "wrong").map((w) => w.id);
}

export function summary(history: History): { rounds: number; known: number; seen: number } {
  const records = Object.values(history.words);
  return { rounds: history.rounds, known: records.filter((r) => r.last === "correct").length, seen: records.length };
}
