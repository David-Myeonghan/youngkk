import type { KeyValue } from "../../../quiz-state/progress";
import { WORDS_TIMEOUT_MS } from "../../../quiz-state/words";
import { refreshStored, type RefreshResult } from "../net/refreshStored";
import { SAVED_WORDS_KEY, acceptable } from "./source";

export type { RefreshResult };

export interface RefreshDeps {
  fetchFn: typeof fetch;
  url: string;
  store: KeyValue;
  bundledCount: number;
  timeoutMs?: number;
}

/**
 * 뒤에서 단어 파일을 받아 쓸 만하면 기기에 보관한다. 지금 쓰는 목록은 바꾸지 않는다 —
 * 풀던 판의 단어가 도중에 사라지지 않게, 보관한 것은 다음에 켤 때 currentWords 가 읽는다.
 */
export function refreshWords(deps: RefreshDeps): Promise<RefreshResult> {
  return refreshStored({
    fetchFn: deps.fetchFn,
    url: deps.url,
    store: deps.store,
    key: SAVED_WORDS_KEY,
    timeoutMs: deps.timeoutMs ?? WORDS_TIMEOUT_MS,
    init: { cache: "no-cache" },
    accept: (body) => acceptable(body, deps.bundledCount),
    // count 를 같이 적는다: 다음에 켤 때 currentWords 가 같은 acceptable(잘림 검사 포함)로 읽는다.
    serialize: (words) => JSON.stringify({ count: words.length, words }),
  });
}
