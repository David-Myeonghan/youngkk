// 게시된 단어를 읽어 웹 · 앱에 내준다. 초안(draft)과 은퇴(retired)는 여기서 절대 나가지 않는다(쿼리가 active 만 읽는다).

import type { PublicWord } from "../../registry/word-rules";
import { matchesEtag, weakEtagOf } from "./etag";

export type { PublicWord };

/** 브라우저 · 중간 캐시가 매번 다시 묻게 한다(Worker 의 가장자리 캐시만 60초씩 담는다). ETag 가 같으면 304 로 본문을 아낀다. */
export const WORDS_CACHE_CONTROL = "public, max-age=0, must-revalidate";

type PublicRow = {
  id: string; word: string; meaning: string; examples: string; origin: string | null; funny_wrong: string; added_at: string; sources: string;
  variants: string;
};

const PUBLIC_COLUMNS = "id, word, meaning, examples, origin, funny_wrong, added_at, sources, variants";

/** 변형이 있을 때만 variants 칸을 단다(관리 응답 · 공개 응답이 같이 쓴다). */
export const withVariants = (variants: string[]) => (variants.length === 0 ? {} : { variants });

const toPublic = (row: PublicRow): PublicWord => ({
  id: row.id,
  word: row.word,
  meaning: row.meaning,
  examples: JSON.parse(row.examples) as string[],
  ...(row.origin === null ? {} : { origin: row.origin }),
  funnyWrong: JSON.parse(row.funny_wrong) as string[],
  addedAt: row.added_at,
  sources: JSON.parse(row.sources) as string[],
  // 변형이 없는 단어는 칸을 싣지 않는다(그 단어의 응답 바이트가 전과 같다). 앱 1.0.0 은 이 칸을 모르고 버린다(quiz-state/words.ts).
  ...withVariants(JSON.parse(row.variants) as string[]),
});

export async function readPublicWords(env: Env, locale: string): Promise<PublicWord[]> {
  const { results } = await env.DB.prepare(
    `SELECT ${PUBLIC_COLUMNS} FROM words WHERE locale = ? AND status = 'active' ORDER BY id`,
  ).bind(locale).all<PublicRow>();
  return results.map(toPublic);
}

/** 단어 페이지(/w/<id>)가 그리는 한 단어. 게시된(active) 것만 읽는다. 초안 · 은퇴 · 없는 아이디는 null. DB 가 실패하면 던진다. */
export async function readPublicWord(env: Env, locale: string, id: string): Promise<PublicWord | null> {
  const row = await env.DB.prepare(
    `SELECT ${PUBLIC_COLUMNS} FROM words WHERE locale = ? AND id = ? AND status = 'active'`,
  ).bind(locale, id).first<PublicRow>();
  return row === null ? null : toPublic(row);
}

/** GET /words.<locale>.json 의 응답. `{ locale, count, words }`, `Cache-Control: public, max-age=0, must-revalidate`, 본문 SHA-256 앞 16자리의 약한 ETag, `If-None-Match` 가 같으면 304. */
export async function wordsResponse(request: Request, env: Env, locale: string): Promise<Response> {
  let words: PublicWord[];
  try {
    words = await readPublicWords(env, locale);
  } catch (error) {
    // 웹은 이 응답을 「단어 요청 실패」 화면으로 보인다. 실패한 응답을 어느 캐시도 잡지 않게 한다.
    console.error("words read failed", error);
    return Response.json({ code: "UNAVAILABLE" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
  const body = JSON.stringify({ locale, count: words.length, words });
  const headers = { "Cache-Control": WORDS_CACHE_CONTROL, ETag: await weakEtagOf(body) };
  if (matchesEtag(request.headers.get("If-None-Match"), headers.ETag)) return new Response(null, { status: 304, headers });
  return new Response(body, { headers: { ...headers, "Content-Type": "application/json; charset=utf-8" } });
}
