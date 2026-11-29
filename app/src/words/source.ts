import type { Word } from "../../../quiz-core/types";
import type { KeyValue } from "../../../quiz-state/progress";
import { LOCALE } from "../../../quiz-state/locale";
import { isWholeWordFile, parseWords } from "../../../quiz-state/words";

export const SAVED_WORDS_KEY = "yk.words.v1";
export const MIN_ROUND_WORDS = 4; // 보기 넷을 만들 수 있는 최소

/** 웹 출처에 올라 있는 단어 파일 주소. 꾸러미를 만드는 스크립트와 앱의 뒤 받기가 같은 곳을 본다. */
export const wordsUrlFor = (origin: string): string => `${origin}/words.${LOCALE}.json`;

/**
 * 받은 본문이 쓸 만한지: 모양이 맞고, 잘리지 않았고(count === words 길이),
 * 읽힌 단어가 꾸러미의 절반(올림) 이상이고 MIN_ROUND_WORDS 이상.
 * 꾸러미 수 이상을 요구하지 않는다: 서버에서 단어를 내리면(120 → 119) 새 앱을 내기 전에도 기기에 닿아야 한다.
 * 절반 아래로 줄어든 것은 게시 사고로 보고 받지 않는다.
 */
export function acceptable(body: unknown, bundledCount: number): Word[] | null {
  if (!isWholeWordFile(body)) return null;
  const words = parseWords(body);
  if (words === null) return null;
  return words.length >= Math.max(MIN_ROUND_WORDS, Math.ceil(bundledCount / 2)) ? words : null;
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
  // 꾸러미의 절반에 못 미치는 것도 지운다: 새 판 앱의 꾸러미가 훨씬 크면 옛 보관본은 다시 쓸 일이 없다.
  const words = acceptable(body, bundled.length);
  if (words === null) forget(store);
  return words ?? bundled;
}
