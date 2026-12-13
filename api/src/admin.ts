// 단어 관리 API. 전부 `Authorization: Bearer <ADMIN_TOKEN>` 이 있어야 한다.
// 초안을 넣고(PUT) 상태만 바꾼다(POST status). 형식 · 규칙은 단어 명령(tools/words)과 같은 registry/word-rules.ts 로 본다.
import { match } from "ts-pattern";
import { bannedFor } from "../../registry/banned";
import { checkWord, isWordId, isWordStatus, normKey, parseWord, type Word, type WordStatus } from "../../registry/word-rules";
import { isAuthorized } from "./auth";
import { json, type Handler } from "./http";
import { badRequest, parseLocale, readJsonObject } from "./validate";

const MAX_STATUS_IDS = 200;

const unauthorized = () => json("UNAUTHORIZED", 401);
const authorized = (request: Request, env: Env) => isAuthorized(request, env.ADMIN_TOKEN);

type WordRow = {
  locale: string; id: string; status: WordStatus; word: string; meaning: string; examples: string; origin: string | null;
  funny_wrong: string; sources: string; added_by: Word["addedBy"]; added_at: string; variants: string;
};

const variantsOf = (json: string): string[] => JSON.parse(json) as string[];

const toWord = (row: WordRow): Word => ({
  id: row.id,
  locale: row.locale,
  kind: "word",
  word: row.word,
  meaning: row.meaning,
  examples: JSON.parse(row.examples) as string[],
  ...(row.origin === null ? {} : { origin: row.origin }),
  funnyWrong: JSON.parse(row.funny_wrong) as string[],
  sources: JSON.parse(row.sources) as string[],
  ...(variantsOf(row.variants).length === 0 ? {} : { variants: variantsOf(row.variants) }),
  addedBy: row.added_by,
  addedAt: row.added_at,
  status: row.status,
});

const COLUMNS = "locale, id, status, word, meaning, examples, origin, funny_wrong, sources, added_by, added_at, variants";

/** GET /api/admin/words?locale=ko-KR&status=draft|active|retired|all → 200 `{ words }`, id 순. */
export const getAdminWords: Handler = async (request, env) => {
  if (!(await authorized(request, env))) return unauthorized();
  const params = new URL(request.url).searchParams;
  const locale = parseLocale(params.get("locale"));
  const filter = params.get("status");
  if (locale === null || (filter !== "all" && !isWordStatus(filter))) return badRequest();
  const statement = match(filter)
    .with("all", () => env.DB.prepare(`SELECT ${COLUMNS} FROM words WHERE locale = ? ORDER BY id`).bind(locale))
    .otherwise((status) => env.DB.prepare(`SELECT ${COLUMNS} FROM words WHERE locale = ? AND status = ? ORDER BY id`).bind(locale, status));
  const { results } = await statement.all<WordRow>();
  return Response.json({ words: results.map(toWord) }, { headers: { "Cache-Control": "no-store" } });
};

/** 유일 색인 (locale, word_key) 에 걸린 오류인지. 같은 말이 두 번 들어오는 것은 이 색인이 막는다(먼저 읽고 넣으면 둘이 동시에 들어올 수 있다). */
const isWordKeyConflict = (error: unknown): boolean =>
  error instanceof Error && error.message.includes("UNIQUE constraint failed: words.locale, words.word_key");

/**
 * 이 단어의 변형이 같은 로케일 다른 단어의 말 · 변형과 같거나, 이 단어의 말이 다른 단어의 변형과 같으면 그 단어의 아이디.
 * 말끼리 같은 것은 유일 색인이 막는다(DUPLICATE). 겹치면 퀴즈에서 정답이 둘이 된다.
 */
async function variantConflict(env: Env, word: Word): Promise<string | null> {
  const mine = new Set((word.variants ?? []).map(normKey));
  const key = normKey(word.word);
  const { results } = await env.DB.prepare("SELECT id, word_key, variants FROM words WHERE locale = ? AND id <> ?")
    .bind(word.locale, word.id).all<{ id: string; word_key: string; variants: string }>();
  for (const row of results) {
    const theirs = variantsOf(row.variants).map(normKey);
    if (mine.has(row.word_key) || theirs.some((v) => mine.has(v) || v === key)) return row.id;
  }
  return null;
}

/** PUT /api/admin/words `{ word }` → 새 단어는 draft 로 201, 있던 단어는 내용만 바꿔 200(상태는 그대로). 보낸 status 는 쓰지 않는다. */
export const putAdminWord: Handler = async (request, env, now) => {
  if (!(await authorized(request, env))) return unauthorized();
  const read = await readJsonObject(request);
  if (!read.ok) return read.response;
  const parsed = parseWord(read.value.word);
  if (!parsed.ok) return badRequest();
  const word = parsed.word;
  const problems = checkWord(word, bannedFor(word.locale));
  if (problems.length > 0) return Response.json({ code: "INVALID", problems }, { status: 422 });

  const conflict = await variantConflict(env, word);
  if (conflict !== null) return Response.json({ code: "VARIANT_CONFLICT", id: conflict }, { status: 409 });

  const at = new Date(now()).toISOString();
  const content = [
    word.word, normKey(word.word), word.meaning, JSON.stringify(word.examples), word.origin ?? null,
    JSON.stringify(word.funnyWrong), JSON.stringify(word.sources), word.addedBy, word.addedAt, at, JSON.stringify(word.variants ?? []),
  ];
  try {
    const inserted = await env.DB.prepare(
      `INSERT INTO words (locale, id, status, word, word_key, meaning, examples, origin, funny_wrong, sources, added_by, added_at, updated_at, variants)
       VALUES (?1, ?2, 'draft', ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)
       ON CONFLICT (locale, id) DO NOTHING`,
    ).bind(word.locale, word.id, ...content).run();
    if (inserted.meta.changes > 0) return Response.json({ word: { ...word, status: "draft" } }, { status: 201 });

    const updated = await env.DB.prepare(
      `UPDATE words SET word = ?3, word_key = ?4, meaning = ?5, examples = ?6, origin = ?7, funny_wrong = ?8, sources = ?9,
         added_by = ?10, added_at = ?11, updated_at = ?12, variants = ?13
       WHERE locale = ?1 AND id = ?2 RETURNING status`,
    ).bind(word.locale, word.id, ...content).first<{ status: WordStatus }>();
    // 단어를 지우는 길이 없으니, 넣기가 (locale, id) 충돌로 건너뛰었으면 그 줄은 있다.
    if (updated === null) throw new Error(`words: ${word.locale}/${word.id} 가 넣기와 바꾸기 사이에 사라졌어요`);
    return Response.json({ word: { ...word, status: updated.status } });
  } catch (error) {
    if (!isWordKeyConflict(error)) throw error;
    const other = await env.DB.prepare("SELECT id FROM words WHERE locale = ? AND word_key = ?")
      .bind(word.locale, normKey(word.word)).first<{ id: string }>();
    if (other === null) throw error;
    return Response.json({ code: "DUPLICATE", id: other.id }, { status: 409 });
  }
};

const parseIds = (value: unknown): string[] | null =>
  Array.isArray(value) && value.length >= 1 && value.length <= MAX_STATUS_IDS && value.every(isWordId) ? value : null;

/**
 * POST /api/admin/words/status `{ locale, ids, status }` → 200 `{ changed, missing }`.
 * changed 는 상태가 실제로 바뀐 수(이미 그 상태였던 것은 세지 않는다), missing 은 그 로케일에 없는 아이디다.
 */
export const postAdminWordStatus: Handler = async (request, env, now) => {
  if (!(await authorized(request, env))) return unauthorized();
  const read = await readJsonObject(request);
  if (!read.ok) return read.response;
  const locale = parseLocale(read.value.locale);
  const ids = parseIds(read.value.ids);
  const status = read.value.status;
  if (locale === null || ids === null || !isWordStatus(status)) return badRequest();

  // D1 은 한 문장에 묶는 값이 100개까지라 아이디 목록을 JSON 글 하나로 넘겨 json_each 로 편다.
  const list = JSON.stringify(ids);
  const [found, updated] = await env.DB.batch<{ id: string }>([
    env.DB.prepare("SELECT id FROM words WHERE locale = ?1 AND id IN (SELECT value FROM json_each(?2))").bind(locale, list),
    env.DB.prepare(
      "UPDATE words SET status = ?3, updated_at = ?4 WHERE locale = ?1 AND status <> ?3 AND id IN (SELECT value FROM json_each(?2))",
    ).bind(locale, list, status, new Date(now()).toISOString()),
  ]);
  const existing = new Set(found.results.map((row) => row.id));
  const missing = [...new Set(ids)].filter((id) => !existing.has(id));
  return Response.json({ changed: updated.meta.changes, missing });
};
