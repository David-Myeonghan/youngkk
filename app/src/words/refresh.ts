import type { KeyValue } from "../../../quiz-state/progress";
import { WORDS_TIMEOUT_MS } from "../../../quiz-state/words";
import { deadline } from "../../../telemetry/timeout";
import { SAVED_WORDS_KEY, acceptable } from "./source";

export type RefreshResult = "saved" | "rejected" | "failed";

export interface RefreshDeps {
  fetchFn: typeof fetch;
  url: string;
  store: KeyValue;
  bundledCount: number;
  timeoutMs?: number;
}

type Download = { ok: false } | { ok: true; text: string };

async function download(fetchFn: typeof fetch, url: string, signal: AbortSignal): Promise<Download> {
  try {
    const res = await fetchFn(url, { cache: "no-cache", signal });
    if (!res.ok) return { ok: false };
    return { ok: true, text: await res.text() };
  } catch {
    return { ok: false };
  }
}

/**
 * 뒤에서 단어 파일을 받아 쓸 만하면 기기에 보관한다. 지금 쓰는 목록은 바꾸지 않는다 —
 * 풀던 판의 단어가 도중에 사라지지 않게, 보관한 것은 다음에 켤 때 currentWords 가 읽는다.
 * 받기 · 읽기 전체에 시간 제한을 둔다(본문을 읽다 멈추는 응답도 끊는다).
 */
export async function refreshWords(deps: RefreshDeps): Promise<RefreshResult> {
  const limit = deadline(deps.timeoutMs ?? WORDS_TIMEOUT_MS);
  let got: Download | null;
  try {
    got = await limit.race(download(deps.fetchFn, deps.url, limit.signal));
  } finally {
    limit.clear();
  }
  if (got === null || !got.ok) return "failed";
  let body: unknown;
  try {
    body = JSON.parse(got.text);
  } catch {
    return "rejected";
  }
  const words = acceptable(body, deps.bundledCount);
  if (words === null) return "rejected";
  try {
    // count 를 같이 적는다: 다음에 켤 때 currentWords 가 같은 acceptable(잘림 검사 포함)로 읽는다.
    deps.store.set(SAVED_WORDS_KEY, JSON.stringify({ count: words.length, words }));
  } catch {
    return "failed";
  }
  return "saved";
}
