import type { Word } from "../../../quiz-core/types";
import { wrongWordIds, type History } from "../history/history";

/**
 * 홈과 결과의 「틀린 단어 다시 풀기 (n)」. n 은 지금 목록에 있는, 마지막에 틀린 단어 수이고 없으면 버튼이 없다.
 * 판은 이 단어들로 만든다(beginReview). 열 개가 넘으면 판은 그중 열 개다.
 */
export interface ReviewEntry {
  wordIds: string[];
  label: string;
}

export function reviewEntry(history: History, words: Word[]): ReviewEntry | null {
  const wordIds = wrongWordIds(history, words);
  return wordIds.length > 0 ? { wordIds, label: `틀린 단어 다시 풀기 (${wordIds.length})` } : null;
}
