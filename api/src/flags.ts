// 기능 스위치(feature flag). 앱은 GET /api/flags 로 지금 상태를 읽고, 관리 화면은 /api/admin/flags 로 상태를 바꾼다.
// 상태는 셋: all_a(모두 A, 기본값이자 비상 정지) · split(반반 실험) · all_b(모두 B).
// split 이 아닌 상태에서 split 으로 들어갈 때마다 run 이 1 오르고, 실험 이름은 <name>-<run> 이다.
// 그래서 멈췄다 다시 연 실험은 이름이 달라 앞 숫자와 섞이지 않는다.
import { isAuthorized } from "./auth";
import { json, type Handler } from "./http";
import { badRequest, readJsonObject } from "./validate";

export const FLAG_STATES = ["all_a", "split", "all_b"] as const;
export type FlagState = (typeof FLAG_STATES)[number];

export type FlagDef = { name: string; a: string; b: string; note: string };

/** 이 앱의 flag. 여기 없는 이름은 상태를 바꿀 수 없다(404). */
export const FLAGS: readonly FlagDef[] = [{ name: "funny-wrong", a: "on", b: "off", note: "오답 보기에 웃긴 뜻을 섞는다" }];

export type PublicFlag = { state: "all_a" } | { state: "split"; experiment: string } | { state: "all_b" };
export type PublicFlags = { version: 1; flags: Record<string, PublicFlag> };

export type AdminFlag = FlagDef & { state: FlagState; experiment: string | null; run: number; updatedAt: string | null };
export type FlagLogEntry = { name: string; from: FlagState; to: FlagState; experiment: string | null; by: string; at: string };

const MAX_LOG = 50;
const MAX_BY = 100;
const MAX_TRIES = 3;

type Row = { name: string; state: FlagState; run: number; updated_at: string };

export const isFlagState = (value: unknown): value is FlagState =>
  typeof value === "string" && (FLAG_STATES as readonly string[]).includes(value);

/** 실험 이름 꼴은 여기 한 곳에서만 만든다. */
const experimentName = (name: string, run: number): string => `${name}-${run}`;
const experimentOf = (name: string, state: FlagState, run: number): string | null => (state === "split" ? experimentName(name, run) : null);

const readRows = async (env: Env): Promise<Map<string, Row>> => {
  const { results } = await env.DB.prepare("SELECT name, state, run, updated_at FROM flags").all<Row>();
  return new Map(results.map((row) => [row.name, row]));
};

const toAdmin = (def: FlagDef, row: Row | undefined): AdminFlag => {
  const state = row?.state ?? "all_a";
  const run = row?.run ?? 0;
  return { ...def, state, experiment: experimentOf(def.name, state, run), run, updatedAt: row?.updated_at ?? null };
};

const toPublic = (name: string, state: FlagState, run: number): PublicFlag =>
  state === "split" ? { state, experiment: experimentName(name, run) } : { state };

/** GET /api/flags → 200 `{ version: 1, flags }`. 누구나 읽는다. 앱이 켤 때 · 앞으로 돌아올 때 읽으니 60초 캐시를 허락한다. */
export const getFlags: Handler = async (_request, env) => {
  const rows = await readRows(env);
  const flags: Record<string, PublicFlag> = {};
  for (const def of FLAGS) {
    const flag = toAdmin(def, rows.get(def.name));
    flags[def.name] = toPublic(def.name, flag.state, flag.run);
  }
  const body: PublicFlags = { version: 1, flags };
  return Response.json(body, { headers: { "Cache-Control": "public, max-age=60" } });
};

const unauthorized = () => json("UNAUTHORIZED", 401);
const NO_STORE = { "Cache-Control": "no-store" };

/** GET /api/admin/flags → 200 `{ flags, log }`. log 는 최근 50건, 새것부터. */
export const getAdminFlags: Handler = async (request, env) => {
  if (!(await isAuthorized(request, env.ADMIN_TOKEN))) return unauthorized();
  const rows = await readRows(env);
  const { results } = await env.DB.prepare(
    "SELECT name, from_state, to_state, run, by, at FROM flag_log ORDER BY id DESC LIMIT ?",
  ).bind(MAX_LOG).all<{ name: string; from_state: FlagState; to_state: FlagState; run: number; by: string; at: string }>();
  const log: FlagLogEntry[] = results.map((r) => ({
    name: r.name, from: r.from_state, to: r.to_state, experiment: experimentOf(r.name, r.to_state, r.run), by: r.by, at: r.at,
  }));
  return Response.json({ flags: FLAGS.map((def) => toAdmin(def, rows.get(def.name))), log }, { headers: NO_STORE });
};

// 바꾼 사람 이름. 제어 문자 · 서식 문자(방향 바꾸기 등)는 받지 않는다(기록 화면을 깨뜨린다). 단어 규칙(registry/word-rules.ts)과 같은 판정.
const hasControl = (text: string): boolean => /[\p{Cc}\p{Cf}]/u.test(text);
const parseBy = (value: unknown): string | null =>
  typeof value === "string" && value.trim().length >= 1 && value.length <= MAX_BY && !hasControl(value) ? value.trim() : null;

/**
 * PUT /api/admin/flags `{ name, state, by }` → 200 `{ flag }`.
 * 지금 상태와 같으면 아무것도 적지 않고 지금 값을 돌려준다. 다르면 「내가 읽은 상태일 때만」 바꾸고 기록을 남긴다 —
 * 두 화면이 동시에 split 을 눌러도 run 은 한 번만 오른다. 세 번 다 어긋나면 409 CONFLICT.
 */
export const putAdminFlag: Handler = async (request, env, now) => {
  if (!(await isAuthorized(request, env.ADMIN_TOKEN))) return unauthorized();
  const read = await readJsonObject(request);
  if (!read.ok) return read.response;
  const { name, state } = read.value;
  const by = parseBy(read.value.by);
  if (typeof name !== "string" || !isFlagState(state) || by === null) return badRequest();
  const def = FLAGS.find((f) => f.name === name);
  if (def === undefined) return json("UNKNOWN_FLAG", 404);

  for (let attempt = 0; attempt < MAX_TRIES; attempt++) {
    const current = toAdmin(def, (await readRows(env)).get(def.name));
    if (current.state === state) return Response.json({ flag: current }, { headers: NO_STORE });
    const run = state === "split" ? current.run + 1 : current.run;
    const at = new Date(now()).toISOString();
    // 줄이 없을 때는 넣고, 있을 때는 읽은 상태 · run 그대로일 때만 바꾼다. 기록은 바로 앞 문장이 한 줄을 바꿨을 때만 넣는다(한 묶음 = 한 트랜잭션).
    const [changed] = await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO flags (name, state, run, updated_at) VALUES (?1, ?2, ?3, ?4)
         ON CONFLICT (name) DO UPDATE SET state = excluded.state, run = excluded.run, updated_at = excluded.updated_at
         WHERE flags.state = ?5 AND flags.run = ?6`,
      ).bind(def.name, state, run, at, current.state, current.run),
      env.DB.prepare(
        "INSERT INTO flag_log (name, from_state, to_state, run, by, at) SELECT ?1, ?2, ?3, ?4, ?5, ?6 WHERE changes() = 1",
      ).bind(def.name, current.state, state, run, by, at),
    ]);
    if (changed.meta.changes === 1) {
      return Response.json({ flag: { ...current, state, run, experiment: experimentOf(def.name, state, run), updatedAt: at } }, { headers: NO_STORE });
    }
  }
  return json("CONFLICT", 409);
};
