// 단어 · 관리 시험이 같이 쓰는 도우미. 관리 API 는 Worker 의 진짜 길(exports.default)로 부른다.
import { env, exports } from "cloudflare:workers";
import type { Word, WordStatus } from "../../registry/word-rules";

export { sampleWord } from "../../registry/testkit";

export const BASE = "https://youngkk.test";

type AdminInit = { method?: string; body?: unknown; rawBody?: string; auth?: string | null; origin?: string };

/** 관리 API 를 부른다. auth 를 주지 않으면 서버의 토큰(env.ADMIN_TOKEN)을 단다. null 이면 머리말을 달지 않는다. */
export const admin = (path: string, { method = "GET", body, rawBody, auth, origin }: AdminInit = {}) => {
  const headers: Record<string, string> = {};
  const authorization = auth === undefined ? `Bearer ${env.ADMIN_TOKEN}` : auth;
  if (authorization !== null) headers.Authorization = authorization;
  if (origin !== undefined) headers.Origin = origin;
  const payload = rawBody ?? (body === undefined ? undefined : JSON.stringify(body));
  if (payload !== undefined) headers["Content-Type"] = "application/json";
  return exports.default.fetch(new Request(`${BASE}${path}`, { method, headers, body: payload }));
};

export const putWord = (word: Word) => admin("/api/admin/words", { method: "PUT", body: { word } });

export const setStatus = (ids: string[], status: WordStatus, locale = "ko-KR") =>
  admin("/api/admin/words/status", { method: "POST", body: { locale, ids, status } });

export const listWords = async (status: WordStatus | "all", locale = "ko-KR") => {
  const res = await admin(`/api/admin/words?locale=${locale}&status=${status}`);
  return (await res.json<{ words: Word[] }>()).words;
};

export const clearWords = () => env.DB.prepare("DELETE FROM words").run();
