import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { LOCALE } from "../../quiz-state/locale";
import { WORDS_TIMEOUT_MS, isWholeWordFile, parseWords } from "../../quiz-state/words";
import { deadline } from "../../telemetry/timeout";
import { originOf } from "../src/navigation";
import { BUNDLED_WORDS_PATH, FIXTURE_SOURCE } from "../src/words/countFile";
import { MIN_ROUND_WORDS, wordsUrlFor } from "../src/words/source";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

/** 개발 · 시뮬레이터 빌드가 쓰는 저장소의 시험용 가짜 단어. */
export const FIXTURE_FILE = join(ROOT, "web", "e2e", "fixtures", `words.${LOCALE}.json`);

export class WordsError extends Error {}

export interface WordsOptions {
  fixture: boolean;
  min: number;
}

export function parseArgs(argv: readonly string[]): WordsOptions {
  const options: WordsOptions = { fixture: false, min: MIN_ROUND_WORDS };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--fixture") {
      options.fixture = true;
    } else if (arg === "--min") {
      const value = argv[i + 1];
      const min = Number(value);
      if (value === undefined || !Number.isInteger(min) || min < 1) throw new WordsError(`--min 뒤에는 1 이상의 정수를 주세요. 받은 값: ${JSON.stringify(value)}`);
      options.min = min;
      i += 1;
    } else {
      throw new WordsError(`모르는 인자예요: ${arg}. 쓸 수 있는 것: --fixture, --min <n>`);
    }
  }
  return options;
}

/**
 * EXPO_PUBLIC_WEB_URL 의 출처. 앱과 같은 originOf 로 읽는다 — 주소에 경로가 붙어 있어도 앱이 받을 곳과 같은 곳이다.
 * 없거나 http(s) 출처로 읽히지 않으면 던진다.
 */
function sourceOrigin(webUrl: string | undefined): string {
  const origin = originOf(webUrl?.trim() ?? "");
  if (origin === null) {
    throw new WordsError(
      `EXPO_PUBLIC_WEB_URL 에 단어를 받을 웹 주소(https://…)를 주세요. 받은 값: ${JSON.stringify(webUrl)}. 시험용 가짜 단어로 만들려면 --fixture 를 쓰세요.`,
    );
  }
  return origin;
}

/** EXPO_PUBLIC_WEB_URL 의 단어 파일 주소. */
export function sourceUrl(webUrl: string | undefined): string {
  return wordsUrlFor(sourceOrigin(webUrl));
}

async function download(fetchFn: typeof fetch, url: string, timeoutMs: number): Promise<string> {
  const limit = deadline(timeoutMs);
  try {
    const got = await limit.race(
      (async () => {
        const res = await fetchFn(url, { cache: "no-cache", signal: limit.signal });
        if (!res.ok) throw new WordsError(`단어 파일을 받지 못했어요(HTTP ${res.status}): ${url}`);
        return res.text();
      })(),
    );
    if (got === null) throw new WordsError(`${timeoutMs}ms 안에 단어 파일을 받지 못했어요: ${url}`);
    return got;
  } catch (e) {
    if (e instanceof WordsError) throw e;
    throw new WordsError(`단어 파일을 받지 못했어요: ${url} (${e instanceof Error ? e.message : String(e)})`);
  } finally {
    limit.clear();
  }
}

export interface BuildDeps {
  argv: readonly string[];
  env: Record<string, string | undefined>;
  fetchFn: typeof fetch;
  outPath: string;
  readFixture: () => string;
  timeoutMs?: number;
}

export interface BuildResult {
  source: string;
  path: string;
  count: number;
  sha256: string;
}

/**
 * 단어를 받아 앱 꾸러미 파일로 쓴다. 받기 실패 · 모양 틀림 · --min 미달이면 쓰지 않고 던진다.
 * 파일의 `source` 에는 받은 서버의 출처(가짜 단어면 FIXTURE_SOURCE)를 적는다. 스토어 빌드 검사가 그 값을 스토어 웹 주소와 견준다.
 */
export async function buildWords(deps: BuildDeps): Promise<BuildResult> {
  const options = parseArgs(deps.argv);
  const origin = options.fixture ? FIXTURE_SOURCE : sourceOrigin(deps.env.EXPO_PUBLIC_WEB_URL);
  const source = options.fixture ? FIXTURE_FILE : wordsUrlFor(origin);
  const text = options.fixture ? deps.readFixture() : await download(deps.fetchFn, source, deps.timeoutMs ?? WORDS_TIMEOUT_MS);
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    throw new WordsError(`단어 파일이 JSON 이 아니에요: ${source}`);
  }
  const words = parseWords(body);
  if (words === null) throw new WordsError(`단어 파일 모양이 틀려요({ words: [...] } 가 아니에요): ${source}`);
  if (!isWholeWordFile(body)) throw new WordsError(`단어 파일이 잘렸어요(count 가 words 길이와 달라요): ${source}`);
  if (words.length < options.min) throw new WordsError(`쓸 수 있는 단어가 ${words.length}개예요. --min ${options.min} 보다 적어서 쓰지 않았어요: ${source}`);
  const bytes = Buffer.from(`${JSON.stringify({ locale: LOCALE, count: words.length, source: origin, words })}\n`, "utf8");
  mkdirSync(dirname(deps.outPath), { recursive: true });
  writeFileSync(deps.outPath, bytes);
  return { source, path: deps.outPath, count: words.length, sha256: createHash("sha256").update(bytes).digest("hex") };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  buildWords({
    argv: process.argv.slice(2),
    env: process.env,
    fetchFn: fetch,
    outPath: BUNDLED_WORDS_PATH,
    readFixture: () => readFileSync(FIXTURE_FILE, "utf8"),
  }).then(
    (r) => console.log(`${r.path}\n단어 ${r.count}개 (출처: ${r.source})\nsha256 ${r.sha256}`),
    (e: unknown) => {
      console.error(e instanceof Error ? e.message : e);
      process.exitCode = 1;
    },
  );
}
