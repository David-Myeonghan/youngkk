// `npm run word` 의 본체. 파일 · 환경 · 네트워크는 deps 로 받는다. node 모듈을 부르지 않아 workerd 시험(api)에서도 그대로 돈다.
// 토큰과 서버 주소는 어떤 출력에도 넣지 않는다. 오류에는 경로(/api/…)만 적는다.
import { match } from "ts-pattern";
import { dayOf } from "../../api/src/time";
import { isRecord, isString } from "../../quiz-state/guards";
import { LOCALE } from "../../quiz-state/locale";
import { bannedFor } from "../../registry/banned";
import { checkWord, isWordId, isWordLocale, isWordStatus, normKey, parseWord, type Word, type WordStatus } from "../../registry/word-rules";
import { createAdminClient, type AdminClient } from "./client";

export interface CliDeps {
  fetch: typeof fetch;
  env: Readonly<Record<string, string | undefined>>;
  /** 기본 토큰 파일(~/.config/youngkk/admin-token)을 찾을 집 폴더. */
  home: string;
  readText(path: string): Promise<string>;
  now(): number;
  out(line: string): void;
  err(line: string): void;
}

const OK = 0;
const REJECTED = 1;
const USAGE_ERROR = 2;

export const USAGE = [
  "사용법: npm run word -- <명령> [옵션]",
  "",
  "  add <파일…>               JSON 파일의 단어(하나 또는 배열)를 초안(draft)으로 넣는다. 있던 아이디는 내용만 바꾼다.",
  "                            빠진 status · addedBy · addedAt 은 서버에 있는 아이디면 서버의 값을,",
  "                            새 아이디면 draft · human · 오늘(서울 날짜)을 쓴다.",
  "                            보내기 전에 전부 검사하고, 하나라도 걸리면 아무것도 보내지 않는다.",
  "  list [--status <상태>]    단어 목록. 상태는 draft · active · retired · all(기본 all).",
  "  publish <아이디…>         게시한다(active).",
  "  retire <아이디…>          내린다(retired).",
  "",
  "옵션",
  `  --locale <로케일>         list · publish · retire 의 로케일(기본 ${LOCALE}). add 는 단어마다 적힌 locale 을 쓴다.`,
  "  --base <주소>             서버 주소. 없으면 환경 변수 YK_BASE. https:// 만 받는다(로컬은 http://localhost · http://127.0.0.1).",
  "  --token-file <파일>       관리 토큰 파일. 없으면 환경 변수 YK_ADMIN_TOKEN, 그것도 없으면 ~/.config/youngkk/admin-token.",
  "  -h, --help                이 사용법.",
  "  값을 받는 옵션은 --옵션=값 으로도 쓴다.",
  "",
  "예",
  "  npm run word -- add new-words.json",
  "  npm run word -- list --status draft",
  "  npm run word -- publish gatsaeng jmt",
  "",
  "끝 코드: 0 성공, 1 검사에 걸림 · 서버가 거절, 2 사용법 · 설정 오류.",
].join("\n");

type Command =
  | { kind: "add"; files: string[] }
  | { kind: "list"; locale: string; status: WordStatus | "all" }
  | { kind: "status"; locale: string; ids: string[]; status: Settable };

/** 명령으로 바꿀 수 있는 상태. 초안은 넣을 때만 생긴다. */
type Settable = Extract<WordStatus, "active" | "retired">;

type Flags = { base?: string; tokenFile?: string; locale?: string; status?: string };
type Parsed = { ok: true; help: true } | { ok: true; help: false; command: Command; flags: Flags } | { ok: false; error: string };

const VALUE_FLAGS: Record<string, keyof Flags> = { "--base": "base", "--token-file": "tokenFile", "--locale": "locale", "--status": "status" };

function parseArgs(argv: readonly string[]): Parsed {
  const flags: Flags = {};
  const words: string[] = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "-h" || arg === "--help") return { ok: true, help: true };
    // --옵션=값 과 --옵션 값 둘 다 받는다. 값에는 서버 주소가 들어 있을 수 있어 오류 글에는 = 앞의 이름만 적는다.
    const eq = arg.startsWith("--") ? arg.indexOf("=") : -1;
    const name = eq < 0 ? arg : arg.slice(0, eq);
    if (Object.hasOwn(VALUE_FLAGS, name)) {
      const value = eq < 0 ? argv[i + 1] : arg.slice(eq + 1);
      if (value === undefined || value === "" || value.startsWith("--")) return { ok: false, error: `${name} 뒤에 값이 필요해요.` };
      flags[VALUE_FLAGS[name]] = value;
      if (eq < 0) i += 1;
    } else if (arg.startsWith("-")) return { ok: false, error: `모르는 옵션이에요: ${name}` };
    else words.push(arg);
  }
  const [name, ...rest] = words;
  if (name === undefined) return { ok: false, error: "명령이 필요해요." };
  if (flags.status !== undefined && name !== "list") return { ok: false, error: "--status 는 list 에만 써요." };
  if (flags.locale !== undefined && name === "add") return { ok: false, error: "add 는 단어마다 적힌 locale 을 써요. --locale 은 받지 않아요." };
  const locale = flags.locale ?? LOCALE;
  if (!isWordLocale(locale)) return { ok: false, error: "--locale 은 ko-KR 같은 모양이어야 해요." };

  const command = match(name)
    .returnType<Command | string>()
    .with("add", () => (rest.length > 0 ? { kind: "add", files: rest } : "add 뒤에 JSON 파일이 필요해요."))
    .with("list", () => {
      const status = flags.status ?? "all";
      // 잘못 넣은 인자가 서버 주소일 수 있어 되풀이해 적지 않는다.
      if (rest.length > 0) return `list 는 인자를 받지 않아요(${rest.length}개를 받았어요). 서버 주소는 --base 로 줘요.`;
      return status === "all" || isWordStatus(status) ? { kind: "list", locale, status } : "--status 는 draft · active · retired · all 가운데 하나예요.";
    })
    .with("publish", "retire", (which) => {
      if (rest.length === 0) return `${which} 뒤에 아이디가 필요해요.`;
      const bad = rest.filter((id) => !isWordId(id));
      if (bad.length > 0) return `아이디 모양(영문 소문자 · 숫자 · -)이 아니에요: ${bad.join(", ")}`;
      return { kind: "status", locale, ids: rest, status: which === "publish" ? "active" : "retired" };
    })
    .otherwise(() => `모르는 명령이에요: ${name}`);
  return typeof command === "string" ? { ok: false, error: command } : { ok: true, help: false, command, flags };
}

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1"]);

/** 서버 주소는 https, 또는 이 컴퓨터의 http 만 받는다. 토큰이 평문으로 남의 서버에 가지 않게 한다. */
function parseBase(raw: string): string | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  const allowed = url.protocol === "https:" || (url.protocol === "http:" && LOCAL_HOSTS.has(url.hostname));
  // 경로가 붙은 주소는 /api/… 를 어디에 붙일지 짐작해야 하므로 받지 않는다.
  const bare = url.username === "" && url.password === "" && url.pathname === "/" && url.search === "" && url.hash === "";
  return allowed && bare ? url.origin : null;
}

type Config = { ok: true; client: AdminClient } | { ok: false; error: string };

async function configure(flags: Flags, deps: CliDeps): Promise<Config> {
  const rawBase = flags.base ?? deps.env.YK_BASE;
  if (rawBase === undefined || rawBase === "") return { ok: false, error: "서버 주소가 없어요. --base 나 환경 변수 YK_BASE 로 주세요." };
  const base = parseBase(rawBase);
  if (base === null) {
    return { ok: false, error: "서버 주소(--base · YK_BASE)는 경로 없는 https:// 주소여야 해요(로컬은 http://localhost · http://127.0.0.1)." };
  }
  const envToken = deps.env.YK_ADMIN_TOKEN;
  let token: string;
  if (flags.tokenFile === undefined && envToken !== undefined && envToken !== "") token = envToken.trim();
  else {
    const tokenFile = flags.tokenFile ?? `${deps.home}/.config/youngkk/admin-token`;
    try {
      token = (await deps.readText(tokenFile)).trim();
    } catch {
      return { ok: false, error: `토큰 파일을 읽지 못했어요: ${tokenFile} (YK_ADMIN_TOKEN 이나 --token-file 로도 줄 수 있어요)` };
    }
  }
  if (token === "") return { ok: false, error: "관리 토큰이 비었어요." };
  return { ok: true, client: createAdminClient({ base, token, fetch: deps.fetch }) };
}

const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

export async function runCli(argv: readonly string[], deps: CliDeps): Promise<number> {
  const parsed = parseArgs(argv);
  if (!parsed.ok) {
    deps.err(parsed.error);
    deps.err("");
    deps.err(USAGE);
    return USAGE_ERROR;
  }
  if (parsed.help) {
    deps.out(USAGE);
    return OK;
  }
  const config = await configure(parsed.flags, deps);
  if (!config.ok) {
    deps.err(config.error);
    return USAGE_ERROR;
  }
  const { client } = config;
  try {
    return await match(parsed.command)
      .with({ kind: "add" }, ({ files }) => add(files, client, deps))
      .with({ kind: "list" }, ({ locale, status }) => list(locale, status, client, deps))
      .with({ kind: "status" }, ({ locale, ids, status }) => setStatus(locale, ids, status, client, deps))
      .exhaustive();
  } catch (error) {
    deps.err(`✗ ${message(error)}`);
    return REJECTED;
  }
}

// ---- add ----

/** where 는 파일 이름, 배열 파일이면 `파일#순번`(1부터). */
type Problem = { where: string; id: string; rule: string; message: string };
type Item = { where: string; data: unknown };
type Entry = { where: string; word: Word };
/** 서버에 이미 있는 단어. 로케일 → 아이디 → 단어. */
type Existing = Map<string, Map<string, Word>>;

const idOf = (data: unknown): string => (isRecord(data) && isString(data.id) ? data.id : "(아이디 없음)");

async function readItems(files: string[], deps: CliDeps): Promise<{ items: Item[]; problems: Problem[] }> {
  const items: Item[] = [];
  const problems: Problem[] = [];
  for (const file of files) {
    let data: unknown;
    try {
      data = JSON.parse(await deps.readText(file));
    } catch (error) {
      problems.push({ where: file, id: "-", rule: "파일", message: `읽지 못했거나 JSON 이 아니에요: ${message(error)}` });
      continue;
    }
    if (Array.isArray(data) && data.length === 0) problems.push({ where: file, id: "-", rule: "파일", message: "단어가 없어요" });
    if (Array.isArray(data)) items.push(...data.map((d, i) => ({ where: `${file}#${i + 1}`, data: d })));
    else items.push({ where: file, data });
  }
  return { items, problems };
}

/** 파일에 적힌 로케일마다 서버의 목록(내린 단어 포함)을 한 번 받는다. 로케일 모양이 틀린 단어는 형식 검사가 막는다. */
async function fetchExisting(items: Item[], client: AdminClient): Promise<Existing> {
  const locales = new Set(items.flatMap(({ data }) => (isRecord(data) && isWordLocale(data.locale) ? [data.locale] : [])));
  const existing: Existing = new Map();
  for (const locale of locales) existing.set(locale, new Map((await client.list(locale, "all")).map((w) => [w.id, w])));
  return existing;
}

/**
 * 사람이 파일에 쓰지 않아도 되는 칸을 채운다. 서버에 있는 아이디는 서버의 값을 그대로 쓴다.
 * 그래야 고쳐 넣은 단어가 새 단어(넣은 날)로 보이지 않고, 제보 · 자동 수집으로 들어온 단어가 human 이 되지 않는다.
 * 새 아이디만 draft · human · 오늘(서울 날짜)이다. kind · locale 은 짐작하지 않는다.
 */
function withDefaults(data: unknown, existing: Existing, today: string): unknown {
  if (!isRecord(data)) return data;
  const old = isString(data.locale) && isString(data.id) ? existing.get(data.locale)?.get(data.id) : undefined;
  const fill = old === undefined
    ? { status: "draft", addedBy: "human", addedAt: today }
    : { status: old.status, addedBy: old.addedBy, addedAt: old.addedAt };
  return { ...fill, ...data };
}

function checkItems(items: Item[], existing: Existing, today: string): { entries: Entry[]; problems: Problem[] } {
  const entries: Entry[] = [];
  const problems: Problem[] = [];
  for (const { where, data } of items) {
    const result = parseWord(withDefaults(data, existing, today));
    if (!result.ok) {
      problems.push(...result.problems.map((p) => ({ where, id: idOf(data), rule: p.rule, message: p.message })));
      continue;
    }
    const word = result.word;
    problems.push(...checkWord(word, bannedFor(word.locale)).map((p) => ({ where, id: word.id, rule: p.rule, message: p.message })));
    entries.push({ where, word });
  }
  return { entries, problems };
}

/** 단어의 말과 변형의 normKey. 다른 단어의 말 · 변형과 하나라도 같으면 퀴즈 정답이 둘이 된다(서버 admin.ts 의 VARIANT_CONFLICT 와 같은 판정). */
const formsOf = (word: Word): string[] => [normKey(word.word), ...(word.variants ?? []).map(normKey)];

/** 한 묶음 안에서 아이디나 같은 말(normKey)이 겹치는 것. 서버는 한 번에 한 단어씩 받으므로 묶음 안의 겹침은 여기서만 보인다. */
function batchDuplicates(entries: Entry[]): Problem[] {
  const ids = new Map<string, Entry>();
  const keys = new Map<string, Entry>();
  const out: Problem[] = [];
  for (const entry of entries) {
    const { word, where } = entry;
    const firstId = ids.get(`${word.locale}\u0000${word.id}`);
    if (firstId !== undefined) {
      out.push({ where, id: word.id, rule: "중복", message: `같은 아이디가 이 묶음에 또 있어요: ${firstId.where}` });
      continue;
    }
    ids.set(`${word.locale}\u0000${word.id}`, entry);
    const forms = formsOf(word).map((f) => `${word.locale}\u0000${f}`);
    const same = keys.get(forms[0]);
    const clash = forms.map((f) => keys.get(f)).find((e) => e !== undefined);
    if (same !== undefined && normKey(same.word.word) === normKey(word.word)) {
      out.push({ where, id: word.id, rule: "중복", message: `「${word.word}」 이 이 묶음에 또 있어요: ${same.word.id} (${same.where})` });
    } else if (clash !== undefined) {
      out.push({ where, id: word.id, rule: "중복", message: `「${word.word}」 의 말 · 변형이 이 묶음의 ${clash.word.id} 의 말 · 변형과 겹쳐요 (${clash.where})` });
    } else for (const f of forms) keys.set(f, entry);
  }
  return out;
}

/** 서버에 같은 말이 다른 아이디로 있는 것(내린 단어 포함). 같은 아이디면 그 단어의 내용을 바꾸는 것이라 괜찮다. */
function serverDuplicates(entries: Entry[], existing: Existing): Problem[] {
  const keys = new Map([...existing].map(([locale, words]) => [locale, new Map([...words.values()].map((w) => [normKey(w.word), w.id]))]));
  // 서버 단어의 말 · 변형 전부. 변형이 겹치는 것은 서버가 409 VARIANT_CONFLICT 로 막는 것을 보내기 전에 본다.
  const forms = new Map([...existing].map(([locale, words]) => [locale, [...words.values()].flatMap((w) => formsOf(w).map((f) => [f, w.id] as const))]));
  return entries.flatMap(({ where, word }) => {
    const other = keys.get(word.locale)?.get(normKey(word.word));
    if (other !== undefined && other !== word.id) return [{ where, id: word.id, rule: "중복", message: `「${word.word}」 이 서버에 이미 있어요: ${other}` }];
    const mine = new Set(formsOf(word));
    const clash = (forms.get(word.locale) ?? []).find(([f, id]) => id !== word.id && mine.has(f));
    return clash !== undefined ? [{ where, id: word.id, rule: "중복", message: `「${word.word}」 의 말 · 변형이 서버의 ${clash[1]} 의 말 · 변형과 겹쳐요` }] : [];
  });
}

const report = (problems: Problem[], deps: CliDeps) => {
  for (const p of problems) deps.err(`✗ ${p.where}  ${p.id}  [${p.rule}]  ${p.message}`);
};

async function add(files: string[], client: AdminClient, deps: CliDeps): Promise<number> {
  const { items, problems } = await readItems(files, deps);
  let existing: Existing;
  try {
    existing = await fetchExisting(items, client);
  } catch (error) {
    // 서버의 값 없이는 빈칸을 채울 수도, 중복을 볼 수도 없다.
    report(problems, deps);
    deps.err(`✗ 서버의 단어 목록을 받지 못해 단어를 검사하지 못했어요: ${message(error)}`);
    deps.err("아무것도 보내지 않았어요.");
    return REJECTED;
  }
  const checked = checkItems(items, existing, dayOf(deps.now()));
  const { entries } = checked;
  problems.push(...checked.problems, ...batchDuplicates(entries), ...serverDuplicates(entries, existing));
  if (problems.length > 0) {
    report(problems, deps);
    deps.err(`문제 ${problems.length}건. 아무것도 보내지 않았어요.`);
    return REJECTED;
  }

  let created = 0;
  let replaced = 0;
  for (const { word } of entries) {
    try {
      const result = await client.put(word);
      deps.out(`${result.created ? "초안으로 넣음" : "내용만 바꿈"} ${word.id} ${word.word}`);
      if (result.created) created += 1;
      else replaced += 1;
    } catch (error) {
      deps.err(`✗ ${word.id}: ${message(error)}`);
      deps.err(`${word.id} 에서 멈췄어요. 앞의 ${created + replaced}개는 보냈고, 남은 ${entries.length - created - replaced - 1}개는 보내지 않았어요.`);
      return REJECTED;
    }
  }
  deps.out(`보낸 단어 ${entries.length}개(새 초안 ${created}개, 내용만 바꿈 ${replaced}개). 게시는 npm run word -- publish <아이디…>`);
  return OK;
}

// ---- list · publish · retire ----

async function list(locale: string, status: WordStatus | "all", client: AdminClient, deps: CliDeps): Promise<number> {
  const words = await client.list(locale, status);
  for (const w of words) deps.out(`${w.id}  ${w.status}  ${w.word}  ${w.meaning}`);
  deps.out(`${locale} ${status} ${words.length}개`);
  return OK;
}

async function setStatus(locale: string, ids: string[], status: Settable, client: AdminClient, deps: CliDeps): Promise<number> {
  const { changed, missing } = await client.setStatus(locale, ids, status);
  const done = match(status)
    .with("active", () => "게시함")
    .with("retired", () => "내림")
    .exhaustive();
  deps.out(`${done} ${changed}개(이미 ${status} 였던 단어는 세지 않아요)`);
  if (missing.length === 0) return OK;
  deps.err(`✗ ${locale} 에 없는 아이디: ${missing.join(", ")}`);
  return REJECTED;
}
