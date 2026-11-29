import type { Word } from "@yk/quiz-core/types";
import { parseWords } from "@yk/quiz-state/words";

export type LoadWordsResult =
  | { ok: true; words: Word[] }
  | { ok: false; reason: "network" | "empty" | "bad-shape" };

export async function loadWords(fetchFn: typeof fetch, locale: string, signal?: AbortSignal): Promise<LoadWordsResult> {
  let text: string;
  try {
    const res = await fetchFn(`/words.${locale}.json`, signal ? { cache: "no-cache", signal } : { cache: "no-cache" });
    if (!res.ok) return { ok: false, reason: "network" };
    text = await res.text();
  } catch {
    return { ok: false, reason: "network" };
  }
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return { ok: false, reason: "bad-shape" };
  }
  const words = parseWords(body);
  if (words === null) return { ok: false, reason: "bad-shape" };
  return words.length > 0 ? { ok: true, words } : { ok: false, reason: "empty" };
}
