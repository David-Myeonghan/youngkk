import type { Word } from "../../../quiz-core/types";
import type { KeyValue } from "../../../quiz-state/progress";
import { parseWords } from "../../../quiz-state/words";

export const SAVED_WORDS_KEY = "yk.words.v1";
export const MIN_ROUND_WORDS = 4; // 보기 넷을 만들 수 있는 최소

/** 받은 본문이 쓸 만한지: 모양이 맞고, 게시된 단어가 꾸러미 수 이상이고 MIN_ROUND_WORDS 이상. */
export function acceptable(body: unknown, bundledCount: number): Word[] | null {
  const words = parseWords(body);
  if (words === null) return null;
  return words.length >= Math.max(bundledCount, MIN_ROUND_WORDS) ? words : null;
}

function forget(store: KeyValue): void {
  try {
    store.remove(SAVED_WORDS_KEY);
  } catch {
    // 못 지워도 매번 꾸러미로 돌아가므로 쓰는 단어는 같다
  }
}

/** 기기에 보관한 것이 쓸 만하면 그것, 아니면 꾸러미. 보관한 것이 깨졌으면 지운다. */
export function currentWords(store: KeyValue, bundled: Word[]): Word[] {
  let text: string | null;
  try {
    text = store.get(SAVED_WORDS_KEY);
  } catch {
    return bundled;
  }
  if (text === null) return bundled;
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    forget(store);
    return bundled;
  }
  // 꾸러미보다 적은 것도 지운다: 새 판 앱의 꾸러미가 더 크면 옛 보관본은 다시 쓸 일이 없다.
  const words = acceptable(body, bundled.length);
  if (words === null) forget(store);
  return words ?? bundled;
}
