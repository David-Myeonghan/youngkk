import { match } from "ts-pattern";
import type { Word } from "../../../quiz-core/types";
import { recordOf, type History } from "../history/history";

export type WordFilter = "all" | "wrong" | "favorite";

export interface WordbookRow {
  id: string;
  word: string;
  meaning: string;
  last: "correct" | "wrong";
  favorite: boolean;
}

export const WORDBOOK_COPY = {
  title: "단어장",
  noneYet: "한 판을 풀면 여기에 모여요",
  noMatch: "여기에 해당하는 단어가 아직 없어요",
  review: "다시 풀기",
  favorite: "즐겨찾기",
} as const;

export const FILTERS: readonly { key: WordFilter; label: string }[] = [
  { key: "all", label: "전체" },
  { key: "wrong", label: "틀린 것" },
  { key: "favorite", label: WORDBOOK_COPY.favorite },
];

const matches = (row: WordbookRow, filter: WordFilter): boolean =>
  match(filter)
    .with("all", () => true)
    .with("wrong", () => row.last === "wrong")
    .with("favorite", () => row.favorite)
    .exhaustive();

/**
 * 단어장의 줄. 기록은 답한 단어에만 생기므로 풀어 본 단어만 나온다. 지금 목록에서 사라진 단어는
 * 뜻을 보일 수 없어서 기록이 남아 있어도 뺀다. 가나다순이다.
 * leaving 에 든 아이디는 거르기에 맞지 않아도 남긴다 — 즐겨찾기에서 별을 끈 줄이 밀려 나가는 동안 자리를 지킨다.
 */
export function wordbookRows(words: Word[], history: History, filter: WordFilter, leaving: ReadonlySet<string> = new Set()): WordbookRow[] {
  return words
    .flatMap((w): WordbookRow[] => {
      const record = recordOf(history, w.id);
      return record === undefined ? [] : [{ id: w.id, word: w.word, meaning: w.meaning, last: record.last, favorite: record.favorite }];
    })
    .filter((row) => matches(row, filter) || leaving.has(row.id))
    .sort((a, b) => a.word.localeCompare(b.word, "ko"));
}

/**
 * 비어 있을 때 무엇을 보일지. rows 는 거르기 전의 줄(`wordbookRows(…, "all")`)이다 —
 * 아직 아무것도 풀지 않았으면 어느 거르기에서든 「한 판을 풀면 여기에 모여요」와 「시작」을 보인다.
 */
export function emptyReason(rows: WordbookRow[], filter: WordFilter): "none-yet" | "no-match" | null {
  if (rows.length === 0) return "none-yet";
  return rows.some((row) => matches(row, filter)) ? null : "no-match";
}

/** 별을 눌러 즐겨찾기에서 빠진 줄을 밀어낼지. 「즐겨찾기」 거르기에서 별을 끈 경우뿐이다. */
export function leavesOnToggle(filter: WordFilter, favoriteNow: boolean): boolean {
  return filter === "favorite" && !favoriteNow;
}
