import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { BUNDLED_WORDS_PATH, FIXTURE_SOURCE, readBundledWordCount, readBundledWordSource } from "./countFile";

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "yk-count-"));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const file = (text: string) => {
  const path = join(dir, "words.json");
  writeFileSync(path, text);
  return path;
};
const word = (id: string) => ({ id, word: id, meaning: id, examples: [], addedAt: "2026-11-01" });

describe("readBundledWordCount", () => {
  it("앱이 읽는 꾸러미 파일 자리를 가리킨다", () => {
    expect(BUNDLED_WORDS_PATH.endsWith(join("app", "assets", "words.ko-KR.json"))).toBe(true);
  });

  it("count 와 words 길이가 같으면 그 수", () => {
    expect(readBundledWordCount(file(JSON.stringify({ locale: "ko-KR", count: 2, words: [word("a"), word("b")] })))).toBe(2);
  });

  it("count 가 words 길이와 다르면 null (손으로 고친 파일을 믿지 않는다)", () => {
    expect(readBundledWordCount(file(JSON.stringify({ count: 150, words: [word("a")] })))).toBeNull();
  });

  it("파일이 없으면 null", () => {
    expect(readBundledWordCount(join(dir, "none.json"))).toBeNull();
  });

  it.each(["{not json", "[]", "null", JSON.stringify({ words: "x", count: 1 }), JSON.stringify({ words: [word("a")] })])("읽을 수 없거나 모양이 틀리면 null: %s", (text) => {
    expect(readBundledWordCount(file(text))).toBeNull();
  });
});

describe("readBundledWordSource", () => {
  it("파일에 적힌 출처를 준다(서버의 출처 또는 가짜 단어 표시)", () => {
    expect(readBundledWordSource(file(JSON.stringify({ locale: "ko-KR", count: 1, source: "https://quiz.example.com", words: [word("a")] })))).toBe("https://quiz.example.com");
    expect(readBundledWordSource(file(JSON.stringify({ locale: "ko-KR", count: 1, source: FIXTURE_SOURCE, words: [word("a")] })))).toBe(FIXTURE_SOURCE);
  });

  it("출처가 없는 옛 파일 · 문자열이 아닌 출처 · 빈 출처는 null", () => {
    expect(readBundledWordSource(file(JSON.stringify({ locale: "ko-KR", count: 1, words: [word("a")] })))).toBeNull();
    expect(readBundledWordSource(file(JSON.stringify({ count: 1, source: 7, words: [word("a")] })))).toBeNull();
    expect(readBundledWordSource(file(JSON.stringify({ count: 1, source: "", words: [word("a")] })))).toBeNull();
  });

  it.each(["{not json", "[]", "null"])("읽을 수 없거나 모양이 틀리면 null: %s", (text) => {
    expect(readBundledWordSource(file(text))).toBeNull();
  });

  it("파일이 없으면 null", () => {
    expect(readBundledWordSource(join(dir, "none.json"))).toBeNull();
  });
});
