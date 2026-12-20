// 단어 한 개의 규칙. 단어 명령(tools/words)과 서버(api/)가 같이 쓰므로 node · ajv 에 기대지 않는다.
// Worker 는 ajv 의 코드 생성(new Function)을 못 돌린다. 그래서 형식은 schema/word.schema.json 과 같은 판정을 손으로 하고,
// word-rules.test.ts 가 ajv 결과와 맞대어 둘이 어긋나지 않게 묶는다.
import { match } from "ts-pattern";

export type WordStatus = "draft" | "active" | "retired";
export const WORD_STATUSES: readonly WordStatus[] = ["draft", "active", "retired"];

export interface Word {
  id: string; locale: string; kind: "word"; word: string; meaning: string;
  examples: string[]; origin?: string; funnyWrong: string[]; sources: string[];
  /** 같은 뜻으로 늘여 쓰거나 바꿔 쓰는 꼴(늘여 쓴 꼴 · 「-하다」를 붙인 꼴 등). 화면의 「이렇게도 써요」 줄이다. 없으면 칸이 없다(빈 목록은 받지 않는다). */
  variants?: string[];
  addedBy: "auto" | "human" | "report"; addedAt: string; status: WordStatus;
}

/** 웹 · 앱에 내주는 칸만 남긴 단어. 상태 · 등록한 쪽 · 로케일은 밖으로 나가지 않는다. sources 는 DB 에 적힌 https 주소 그대로다(앱의 단어 화면 · 웹 단어 페이지가 그린다). */
export interface PublicWord { id: string; word: string; meaning: string; examples: string[]; origin?: string; funnyWrong: string[]; addedAt: string; sources: string[]; variants?: string[] }

export interface RuleProblem { rule: "형식" | "출처" | "금지어" | "퀴즈" | "개인정보"; message: string }

const WORD_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const WORD_LOCALE = /^[a-z]{2}-[A-Z]{2}$/;

/** 같은 말인지 가리는 열쇠. 공백 · 보이지 않는 글자를 지우고 전각 · 대소문자를 맞춘다. */
export const normKey = (s: string) => s.normalize("NFKC").replace(/[\s\p{Cf}]/gu, "").toLowerCase();
export const normText = (s: string) => s.normalize("NFKC").replace(/\p{Cf}/gu, "").replace(/\s+/g, " ").toLowerCase();

// ---- 형식 (schema/word.schema.json 과 같은 판정) ----

/** 스키마의 $defs.text. 공백만인 글, 제어 · 서식 글자(방향 뒤집기 등)를 막고 이모지 이음 글자(ZWJ)만 허용한다. */
const TEXT = /^(?!\s*$)(?:[^\p{Cc}\p{Cf}]|\u200D)+$/u;

/** 스키마의 $defs.text 판정: 공백만인 글이 아니고, 제어 · 서식 글자가 없다(이모지 이음 글자 ZWJ 만 허용). 단어 칸과 flag 기록의 「바꾼 사람」이 같이 쓴다. */
export const isSchemaText = (value: string): boolean => TEXT.test(value);
const DATE = /^(\d\d\d\d)-(\d\d)-(\d\d)$/;
const DAYS = [0, 31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
/** ajv-formats 의 "uri"(full 모드) 정규식을 그대로 옮겼다. 스키마는 여기에 `^https://` 를 더 건다. */
const URI = /^(?:[a-z][a-z0-9+\-.]*:)(?:\/?\/(?:(?:[a-z0-9\-._~!$&'()*+,;=:]|%[0-9a-f]{2})*@)?(?:\[(?:(?:(?:(?:[0-9a-f]{1,4}:){6}|::(?:[0-9a-f]{1,4}:){5}|(?:[0-9a-f]{1,4})?::(?:[0-9a-f]{1,4}:){4}|(?:(?:[0-9a-f]{1,4}:){0,1}[0-9a-f]{1,4})?::(?:[0-9a-f]{1,4}:){3}|(?:(?:[0-9a-f]{1,4}:){0,2}[0-9a-f]{1,4})?::(?:[0-9a-f]{1,4}:){2}|(?:(?:[0-9a-f]{1,4}:){0,3}[0-9a-f]{1,4})?::[0-9a-f]{1,4}:|(?:(?:[0-9a-f]{1,4}:){0,4}[0-9a-f]{1,4})?::)(?:[0-9a-f]{1,4}:[0-9a-f]{1,4}|(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?))|(?:(?:[0-9a-f]{1,4}:){0,5}[0-9a-f]{1,4})?::[0-9a-f]{1,4}|(?:(?:[0-9a-f]{1,4}:){0,6}[0-9a-f]{1,4})?::)|[Vv][0-9a-f]+\.[a-z0-9\-._~!$&'()*+,;=:]+)\]|(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)|(?:[a-z0-9\-._~!$&'()*+,;=]|%[0-9a-f]{2})*)(?::\d*)?(?:\/(?:[a-z0-9\-._~!$&'()*+,;=:@]|%[0-9a-f]{2})*)*|\/(?:(?:[a-z0-9\-._~!$&'()*+,;=:@]|%[0-9a-f]{2})+(?:\/(?:[a-z0-9\-._~!$&'()*+,;=:@]|%[0-9a-f]{2})*)*)?|(?:[a-z0-9\-._~!$&'()*+,;=:@]|%[0-9a-f]{2})+(?:\/(?:[a-z0-9\-._~!$&'()*+,;=:@]|%[0-9a-f]{2})*)*)(?:\?(?:[a-z0-9\-._~!$&'()*+,;=:@/?]|%[0-9a-f]{2})*)?(?:#(?:[a-z0-9\-._~!$&'()*+,;=:@/?]|%[0-9a-f]{2})*)?$/i;

/** 칸 하나를 보고 틀렸으면 까닭, 맞으면 null. */
type FieldRule = (value: unknown) => string | null;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isDate = (s: string): boolean => {
  const m = DATE.exec(s);
  if (m === null) return false;
  const year = Number(m[1]), month = Number(m[2]), day = Number(m[3]);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  return month >= 1 && month <= 12 && day >= 1 && day <= (month === 2 && leap ? 29 : DAYS[month]);
};

// ajv 는 글 길이를 코드 포인트로 센다(이모지 하나가 1자).
const length = (s: string) => [...s].length;

const pattern = (re: RegExp, max: number, what: string): FieldRule => v => {
  if (typeof v !== "string") return "글이어야 해요";
  if (!re.test(v)) return what;
  return length(v) > max ? `${max}자 이하여야 해요` : null;
};

const text = (min: number, max: number): FieldRule => v => {
  if (typeof v !== "string") return "글이어야 해요";
  if (!TEXT.test(v)) return "비었거나 보이지 않는 글자(제어 · 방향 글자)가 있어요";
  const n = length(v);
  return n < min || n > max ? `${min}~${max}자여야 해요(지금 ${n}자)` : null;
};

const list = (min: number, max: number, item: FieldRule): FieldRule => v => {
  if (!Array.isArray(v)) return "목록이어야 해요";
  if (v.length < min || v.length > max) return `${min}~${max}개여야 해요(지금 ${v.length}개)`;
  for (const [i, x] of v.entries()) {
    const why = item(x);
    if (why !== null) return `${i + 1}번째: ${why}`;
  }
  return null;
};

const oneOf = (values: readonly string[]): FieldRule => v =>
  typeof v === "string" && values.includes(v) ? null : `${values.join(" · ")} 가운데 하나여야 해요`;

const httpsUrl: FieldRule = v => {
  if (typeof v !== "string") return "글이어야 해요";
  return v.startsWith("https://") && URI.test(v) ? null : `https 주소가 아니에요: ${v}`;
};

const FIELDS: Record<keyof Word, FieldRule> = {
  id: pattern(WORD_ID, 40, "영문 소문자 · 숫자 · - 만 써요"),
  locale: pattern(WORD_LOCALE, Infinity, "로케일 모양(예: ko-KR)이 아니에요"),
  kind: v => (v === "word" ? null : `"word" 여야 해요`),
  word: text(1, 30),
  meaning: text(2, 60),
  examples: list(2, 5, text(2, 100)),
  origin: text(1, 80),
  funnyWrong: list(1, 3, text(1, 60)),
  sources: list(2, 6, httpsUrl),
  variants: list(1, 5, text(1, 30)),
  addedBy: oneOf(["auto", "human", "report"]),
  addedAt: v => (typeof v === "string" && isDate(v) ? null : "날짜(YYYY-MM-DD)가 아니에요"),
  status: oneOf(WORD_STATUSES),
};
const OPTIONAL: ReadonlySet<string> = new Set<keyof Word>(["origin", "variants"]);

/** 단어 아이디 모양(영문 소문자 · 숫자 · -, 40자 이하)인지. 상태만 바꾸는 요청도 같은 판정을 쓴다. */
export const isWordId = (value: unknown): value is string => FIELDS.id(value) === null;
export const isWordStatus = (value: unknown): value is WordStatus => FIELDS.status(value) === null;
export const isWordLocale = (value: unknown): value is string => FIELDS.locale(value) === null;

/** schema/word.schema.json 과 같은 판정을 손으로 한다(Worker 는 ajv 의 코드 생성을 못 돌린다). */
export function parseWord(data: unknown): { ok: true; word: Word } | { ok: false; problems: RuleProblem[] } {
  if (!isRecord(data)) return { ok: false, problems: [{ rule: "형식", message: "단어는 JSON 객체여야 해요" }] };
  const problems: RuleProblem[] = [];
  for (const key of Object.keys(data)) {
    if (!Object.hasOwn(FIELDS, key)) problems.push({ rule: "형식", message: `${key}: 모르는 칸이에요` });
  }
  const picked: Record<string, unknown> = {};
  for (const [key, rule] of Object.entries(FIELDS)) {
    const value = data[key];
    // ajv 처럼 값이 undefined 인 칸은 없는 칸으로 본다.
    if (value === undefined) {
      if (!OPTIONAL.has(key)) problems.push({ rule: "형식", message: `${key}: 빠졌어요` });
      continue;
    }
    const why = rule(value);
    if (why !== null) problems.push({ rule: "형식", message: `${key}: ${why}` });
    picked[key] = value;
  }
  if (problems.length > 0) return { ok: false, problems };
  // FIELDS 가 칸마다 Word 의 타입을 확인했다.
  return { ok: true, word: picked as unknown as Word };
}

// ---- 출처 ----

const siteOf = (url: string): string | null => {
  try { return new URL(url).hostname.replace(/^(www|m)\./, ""); } catch { return null; }
};

export function platformOf(url: string): string {
  const host = siteOf(url);
  if (host === null) return "invalid";
  if (host === "youtube.com" || host === "youtu.be") return "youtube";
  if (host === "instagram.com") return "instagram";
  if (host === "tiktok.com") return "tiktok";
  return `other:${host}`;
}
const PLATFORMS = new Set(["youtube", "instagram", "tiktok"]);

/** 자동 수집: 공식 API 가 있는 플랫폼만 모으므로, 그 가운데 서로 다른 둘에서 본 말이어야 한다. */
function platformSources(sources: string[]): RuleProblem[] {
  const out: RuleProblem[] = [];
  for (const u of sources) if (!PLATFORMS.has(platformOf(u))) out.push({ rule: "출처", message: `허용 안 된 출처: ${u}` });
  const ps = new Set(sources.map(platformOf).filter(p => PLATFORMS.has(p)));
  if (ps.size < 2) out.push({ rule: "출처", message: `서로 다른 플랫폼 2개 이상 필요 (지금 ${[...ps].join(", ") || "없음"})` });
  return out;
}

/** 사람 · 제보: 사전 · 기사로 확인한 말도 넣을 수 있게, 서로 다른 사이트의 https 주소 둘 이상이면 된다. */
function siteSources(sources: string[]): RuleProblem[] {
  const out: RuleProblem[] = [];
  const sites = new Set<string>();
  for (const u of sources) {
    const site = siteOf(u);
    if (!u.startsWith("https://") || site === null) out.push({ rule: "출처", message: `https 주소가 아님: ${u}` });
    else sites.add(site);
  }
  if (sites.size < 2) out.push({ rule: "출처", message: `서로 다른 사이트 2개 이상 필요 (지금 ${[...sites].join(", ") || "없음"})` });
  return out;
}

export const sourceProblems = (word: Word): RuleProblem[] =>
  match(word.addedBy)
    .with("auto", () => platformSources(word.sources))
    .with("human", "report", () => siteSources(word.sources))
    .exhaustive();

// ---- 금지어 · 퀴즈 · 개인정보 ----

/** 칸마다 따로 본다. 칸을 이어 붙이면 칸 경계에서 우연히 금지어가 만들어진다. */
export function bannedProblems(word: Word, banned: readonly string[]): RuleProblem[] {
  const fields = [word.word, ...(word.variants ?? []), word.meaning, word.origin ?? "", ...word.examples, ...word.funnyWrong].map(normText);
  const hit = banned.filter(b => { const nb = normText(b); return nb !== "" && fields.some(f => f.includes(nb)); });
  return hit.length ? [{ rule: "금지어", message: `금지어 포함: ${hit.join(", ")}` }] : [];
}

export function quizProblems(word: Word): RuleProblem[] {
  const out: RuleProblem[] = []; const m = normKey(word.meaning);
  const k = normKey(word.word);
  // 「킹받다」처럼 -다 로 끝나는 말은 예문에서 활용형(킹받네)으로 나온다.
  const needles = k.length >= 3 && k.endsWith("다") ? [k, k.slice(0, -1)] : [k];
  if (word.funnyWrong.some(f => normKey(f) === m)) out.push({ rule: "퀴즈", message: "웃긴 오답이 뜻과 같음" });
  word.examples.forEach((e, i) => { const ek = normKey(e); if (!needles.some(n => ek.includes(n))) out.push({ rule: "퀴즈", message: `예문 ${i + 1} 에 「${word.word}」 없음` }); });
  if (m === k) out.push({ rule: "퀴즈", message: "뜻이 말과 같음" });
  // 변형이 말과 같거나 변형끼리 같으면 화면에 같은 말이 두 번 보인다.
  const seen = new Set([k]);
  for (const v of word.variants ?? []) {
    const vk = normKey(v);
    if (seen.has(vk)) out.push({ rule: "퀴즈", message: `변형 「${v}」 가 말이나 다른 변형과 같음` });
    seen.add(vk);
  }
  return out;
}

const PII: [string, RegExp][] = [
  ["이메일", /[\w.+-]+@[\w-]+\.[\w.-]+/],
  ["@아이디", /(^|[^\w.])@[A-Za-z][A-Za-z0-9_.]{1,}/],
  ["전화번호", /(?<!\d)(?:\+82[-\s]?|0)1[016789]\s*[-.]?\s*\d{3,4}\s*[-.]?\s*\d{4}(?!\d)/],
];
function contentUrlOk(u: string): boolean {
  let url: URL;
  try { url = new URL(u); } catch { return false; }
  if (url.username || url.password) return false;
  const host = url.hostname.replace(/^(www|m)\./, ""); const p = url.pathname;
  // `%40` 으로 적은 `@` 도 같은 계정 경로다. 풀 수 없는 인코딩은 주소로 받지 않는다.
  let decodedPath: string;
  try { decodedPath = decodeURIComponent(p); } catch { return false; }
  if (decodedPath.includes("/@")) return false;
  if (host === "youtube.com") return (p === "/watch" && !!url.searchParams.get("v")) || /^\/shorts\/[\w-]{11}\/?$/.test(p);
  if (host === "youtu.be") return /^\/[\w-]{11}\/?$/.test(p);
  if (host === "instagram.com") return /^\/(p|reel)\/[\w-]+\/?$/.test(p);
  if (host === "tiktok.com") return /^\/tag\/[^/]+\/?$/.test(p);
  return true;
}
export function piiProblems(word: Word): RuleProblem[] {
  const out: RuleProblem[] = [];
  const texts = [...(word.variants ?? []), word.meaning, word.origin ?? "", ...word.examples, ...word.funnyWrong].map(t => t.normalize("NFKC"));
  for (const [name, re] of PII) if (texts.some(t => re.test(t))) out.push({ rule: "개인정보", message: `${name} 들어 있음` });
  // 출처가 사람 계정을 가리키지 않게 한다. 계정 정보(user:pass@)와 /@계정 경로는 어느 사이트든 막고,
  // 플랫폼(유튜브 · 인스타그램 · 틱톡)은 콘텐츠 주소 모양까지 본다.
  for (const u of word.sources) {
    if (!contentUrlOk(u)) out.push({ rule: "개인정보", message: `콘텐츠 주소만 허용(계정 주소 금지): ${u}` });
  }
  return out;
}

/** 형식 말고의 규칙 전부. banned 는 그 로케일의 금지어. */
export function checkWord(word: Word, banned: readonly string[]): RuleProblem[] {
  return [...sourceProblems(word), ...bannedProblems(word, banned), ...quizProblems(word), ...piiProblems(word)];
}
