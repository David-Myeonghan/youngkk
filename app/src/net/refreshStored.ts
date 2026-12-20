import type { KeyValue } from "../../../quiz-state/progress";
import { deadline } from "../../../telemetry/timeout";

/** saved: 받아서 보관함 · rejected: 받았지만 모양이 틀려 버림 · failed: 못 받았거나 보관하지 못함. */
export type RefreshResult = "saved" | "rejected" | "failed";

export interface RefreshStoredDeps<T> {
  fetchFn: typeof fetch;
  url: string;
  store: KeyValue;
  /** 보관할 키. */
  key: string;
  timeoutMs: number;
  /** fetch 옵션(signal 은 여기서 붙인다). 단어는 cache: "no-cache", flag 는 서버의 60초 캐시를 따른다. */
  init?: RequestInit;
  /** 받은 JSON 을 검사한다. 쓸 수 없으면 null. */
  accept: (body: unknown) => T | null;
  /** 보관할 글. */
  serialize: (value: T) => string;
}

type Download = { ok: false } | { ok: true; text: string };

async function download(fetchFn: typeof fetch, url: string, init: RequestInit | undefined, signal: AbortSignal): Promise<Download> {
  try {
    const res = await fetchFn(url, { ...init, signal });
    if (!res.ok) return { ok: false };
    return { ok: true, text: await res.text() };
  } catch {
    return { ok: false };
  }
}

/**
 * 뒤에서 받아 쓸 만하면 기기에 보관한다. 지금 쓰는 값은 바꾸지 않는다 — 보관한 것은 다음에 읽는 곳(다음 판 · 다음 실행)이 쓴다.
 * 받기 · 읽기 전체에 시간 제한을 둔다(본문을 읽다 멈추는 응답도 끊는다). 단어 목록과 기능 스위치가 같이 쓴다.
 */
export async function refreshStored<T>(deps: RefreshStoredDeps<T>): Promise<RefreshResult> {
  const limit = deadline(deps.timeoutMs);
  let got: Download | null;
  try {
    got = await limit.race(download(deps.fetchFn, deps.url, deps.init, limit.signal));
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
  const value = deps.accept(body);
  if (value === null) return "rejected";
  try {
    deps.store.set(deps.key, deps.serialize(value));
  } catch {
    return "failed";
  }
  return "saved";
}
