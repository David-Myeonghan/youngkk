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
}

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

export function recordRoundDone(store: KeyValue): History {
  const history = loadHistory(store);
  return save(store, { ...history, rounds: history.rounds + 1 });
}

/** 풀어 본 단어만 즐겨찾기할 수 있다. 기록이 없으면 그대로 돌려준다(마지막 결과 없이 기록을 만들지 않는다). */
export function toggleFavorite(store: KeyValue, wordId: string): History {
  const history = loadHistory(store);
  const record = recordOf(history, wordId);
  if (record === undefined) return history;
  return save(store, withRecord(history, wordId, { ...record, favorite: !record.favorite }));
}

/** 마지막에 틀린 단어. 지금 단어 목록에 있는 것만, 목록 순서로. */
export function wrongWordIds(history: History, words: Word[]): string[] {
  return words.filter((w) => recordOf(history, w.id)?.last === "wrong").map((w) => w.id);
}

export function summary(history: History): { rounds: number; known: number; seen: number } {
  const records = Object.values(history.words);
  return { rounds: history.rounds, known: records.filter((r) => r.last === "correct").length, seen: records.length };
}
