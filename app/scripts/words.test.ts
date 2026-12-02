import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Word } from "../../quiz-core/types";
import { parseWords } from "../../quiz-state/words";
import { FIXTURE_SOURCE, readBundledWordCount, readBundledWordSource } from "../src/words/countFile";
import { MIN_ROUND_WORDS } from "../src/words/source";
import { FIXTURE_FILE, WordsError, buildWords, parseArgs, sourceUrl } from "./words";

const word = (id: string): Word => ({ id, word: id, meaning: id, examples: [], addedAt: "2026-11-01" });
const body = (n: number) => JSON.stringify({ locale: "ko-KR", count: n, words: Array.from({ length: n }, (_, i) => word(`w${i}`)) });
const respond = (text: string, status = 200) => vi.fn<typeof fetch>(async () => new Response(text, { status }));

let dir: string;
let out: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "yk-words-"));
  out = join(dir, "assets", "words.ko-KR.json");
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const WEB = { EXPO_PUBLIC_WEB_URL: "https://quiz.example.com" };
const run = (argv: string[], fetchFn: typeof fetch, env: Record<string, string | undefined> = WEB) =>
  buildWords({ argv, env, fetchFn, outPath: out, readFixture: () => readFileSync(FIXTURE_FILE, "utf8") });

describe("parseArgs", () => {
  it(`기본은 서버에서, 최소 MIN_ROUND_WORDS(${MIN_ROUND_WORDS})개 — 앱이 한 판을 만들 수 있는 수`, () => {
    expect(parseArgs([])).toEqual({ fixture: false, min: MIN_ROUND_WORDS });
  });

  it("--fixture · --min", () => {
    expect(parseArgs(["--fixture", "--min", "100"])).toEqual({ fixture: true, min: 100 });
  });

  it.each([["--min"], ["--min", "x"], ["--min", "0"], ["--min", "2.5"], ["--nope"]])("틀린 인자는 던진다: %j", (...argv) => {
    expect(() => parseArgs(argv)).toThrow(WordsError);
  });
});

describe("sourceUrl", () => {
  it.each([
    ["https://quiz.example.com", "https://quiz.example.com/words.ko-KR.json"],
    ["https://quiz.example.com/", "https://quiz.example.com/words.ko-KR.json"],
    ["http://localhost:4173", "http://localhost:4173/words.ko-KR.json"],
    ["https://quiz.example.com/some/path?x=1#y", "https://quiz.example.com/words.ko-KR.json"],
    ["https://Quiz.Example.com:443/", "https://quiz.example.com/words.ko-KR.json"],
  ])("%s → %s", (web, url) => {
    expect(sourceUrl(web)).toBe(url);
  });

  it.each([undefined, "", "  ", "quiz.example.com", "ftp://quiz.example.com", "file:///tmp/x"])("없거나 http(s) 가 아니면 한글 안내와 함께 던진다: %j", (web) => {
    expect(() => sourceUrl(web)).toThrow(/EXPO_PUBLIC_WEB_URL/);
  });
});

describe("buildWords", () => {
  it("서버 본문을 { locale, count, words } 로 쓰고 개수와 쓴 바이트의 SHA-256 을 준다", async () => {
    const fetchFn = respond(body(5));
    const result = await run([], fetchFn);
    expect(fetchFn).toHaveBeenCalledWith("https://quiz.example.com/words.ko-KR.json", expect.objectContaining({ signal: expect.any(AbortSignal) }));
    const written = readFileSync(out);
    expect(result.count).toBe(5);
    expect(result.sha256).toBe(createHash("sha256").update(written).digest("hex"));
    const file = JSON.parse(written.toString("utf8"));
    expect(file).toMatchObject({ locale: "ko-KR", count: 5, source: "https://quiz.example.com" });
    expect(parseWords(file)).toHaveLength(5);
    expect(readBundledWordCount(out)).toBe(5);
    expect(readBundledWordSource(out)).toBe("https://quiz.example.com");
  });

  it("꾸러미의 출처는 주소의 경로 · 대소문자 · 기본 포트를 뺀 출처다 (스토어 검사가 같은 출처로 견준다)", async () => {
    await run([], respond(body(5)), { EXPO_PUBLIC_WEB_URL: "https://Quiz.Example.com:443/some/path" });
    expect(readBundledWordSource(out)).toBe("https://quiz.example.com");
  });

  it("앱이 읽는 parseWords 는 출처가 있는 꾸러미도, 출처가 없는 옛 꾸러미도 그대로 읽는다", async () => {
    await run([], respond(body(5)));
    const file = JSON.parse(readFileSync(out, "utf8"));
    expect(parseWords(file)).toHaveLength(5);
    const old = { locale: file.locale, count: file.count, words: file.words };
    expect(parseWords(old)).toEqual(parseWords(file));
  });

  it("모양이 틀린 단어는 빼고 센다", async () => {
    const text = JSON.stringify({ locale: "ko-KR", count: 5, words: [...JSON.parse(body(4)).words, { id: 3 }] });
    expect((await run([], respond(text))).count).toBe(4);
    expect(readBundledWordCount(out)).toBe(4);
  });

  it("--fixture 는 저장소의 시험용 단어를 쓰고 서버에 묻지 않는다", async () => {
    const fetchFn = respond("never");
    const result = await run(["--fixture"], fetchFn, {});
    expect(fetchFn).not.toHaveBeenCalled();
    expect(result.count).toBe(parseWords(JSON.parse(readFileSync(FIXTURE_FILE, "utf8")))?.length);
    expect(readBundledWordSource(out)).toBe(FIXTURE_SOURCE);
    expect(result.count).toBeGreaterThanOrEqual(4);
  });

  it("주소가 없으면 받지 않고 던진다", async () => {
    const fetchFn = respond(body(5));
    await expect(run([], fetchFn, {})).rejects.toThrow(/EXPO_PUBLIC_WEB_URL/);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("받기 실패(200 아님)면 던지고 파일을 쓰지 않는다", async () => {
    await expect(run([], respond("x", 404))).rejects.toThrow(WordsError);
    expect(() => readFileSync(out)).toThrow();
  });

  it("fetch 가 던지면 던진다", async () => {
    const fetchFn = vi.fn<typeof fetch>(async () => {
      throw new TypeError("fetch failed");
    });
    await expect(run([], fetchFn)).rejects.toThrow(WordsError);
  });

  it.each(["<html>", "{}", JSON.stringify({ words: "x" })])("모양이 틀리면 던진다: %s", async (text) => {
    await expect(run([], respond(text))).rejects.toThrow(WordsError);
    expect(() => readFileSync(out)).toThrow();
  });

  it("잘린 파일(count 와 words 길이가 다름)이면 던지고 파일을 쓰지 않는다", async () => {
    const text = JSON.stringify({ locale: "ko-KR", count: 9, words: JSON.parse(body(5)).words });
    await expect(run([], respond(text))).rejects.toThrow(/잘렸/);
    expect(() => readFileSync(out)).toThrow();
  });

  it("--min 미달이면 던지고 파일을 쓰지 않는다", async () => {
    await expect(run(["--min", "6"], respond(body(5)))).rejects.toThrow(/5개/);
    await expect(run([], respond(body(3)))).rejects.toThrow(WordsError);
    expect(() => readFileSync(out)).toThrow();
  });

  it("응답이 멈추면 제한 시간 뒤 던진다", async () => {
    const hung = vi.fn<typeof fetch>(() => new Promise<Response>(() => {}));
    await expect(
      buildWords({ argv: [], env: WEB, fetchFn: hung, outPath: out, readFixture: () => "", timeoutMs: 20 }),
    ).rejects.toThrow(WordsError);
  });
});
