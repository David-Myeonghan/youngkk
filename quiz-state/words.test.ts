import { describe, expect, it } from "vitest";
import { isWholeWordFile, parseWords } from "./words";

const good = {
  id: "w1",
  word: "갓생",
  meaning: "부지런한 삶",
  examples: ["갓생 살자"],
  origin: "신조어",
  funnyWrong: ["신의 생일"],
  addedAt: "2026-11-01",
};

describe("parseWords", () => {
  it("{ words: [...] } 이면 읽힌 단어를 돌려준다", () => {
    expect(parseWords({ locale: "ko-KR", count: 1, words: [good] })).toEqual([good]);
  });

  it("{ words: [...] } 모양이 아니면 null", () => {
    for (const body of [null, undefined, "x", 3, [good], {}, { words: "x" }, { words: { 0: good } }]) {
      expect(parseWords(body)).toBeNull();
    }
  });

  it("모양이 틀린 단어는 건너뛴다", () => {
    const noId = { ...good, id: 1 };
    const badExamples = { ...good, id: "w2", examples: ["ok", 3] };
    const noAddedAt = { word: "x", meaning: "y", examples: [], id: "w3" };
    expect(parseWords({ words: [noId, good, badExamples, noAddedAt, "w4", null] })).toEqual([good]);
  });

  it("읽힌 단어가 없으면 빈 배열", () => {
    expect(parseWords({ words: [] })).toEqual([]);
    expect(parseWords({ words: [{ id: 1 }] })).toEqual([]);
  });

  it("origin · funnyWrong 은 있을 때만, funnyWrong 의 문자열 아닌 것은 버린다", () => {
    const bare = { id: good.id, word: good.word, meaning: good.meaning, examples: good.examples, addedAt: good.addedAt };
    expect(parseWords({ words: [bare] })).toEqual([bare]);
    expect(parseWords({ words: [{ ...bare, funnyWrong: ["a", 1, "b"] }] })).toEqual([{ ...bare, funnyWrong: ["a", "b"] }]);
  });

  it("sources 는 https 주소 배열이면 그대로(새 배열로) 옮긴다", () => {
    const sources = ["https://ko.wikipedia.org/wiki/x", "https://www.example.com:8443/a?b=1#c", "https://example.org", "https://video.example.com/@someone/1"];
    const [word] = parseWords({ words: [{ ...good, sources }] }) ?? [];
    expect(word).toEqual({ ...good, sources });
    expect(word.sources).not.toBe(sources);
  });

  it("sources 가 없으면 칸을 만들지 않는다(옛 꾸러미 · 옛 저장 단어)", () => {
    expect(parseWords({ words: [good] })?.[0]).not.toHaveProperty("sources");
  });

  it.each([
    ["빈 배열", []],
    ["문자열", "https://example.com"],
    ["숫자가 섞임", ["https://example.com", 3]],
    ["http", ["http://example.com"]],
    ["대문자 스킴", ["HTTPS://example.com"]],
    ["javascript:", ["javascript:alert(1)"]],
    ["호스트 없음", ["https://"]],
    ["사용자 정보가 든 주소", ["https://example.com@evil.example/"]],
    ["공백", ["https://exa mple.com"]],
    ["앞 공백", [" https://example.com"]],
    ["객체", { 0: "https://example.com" }],
  ])("sources 가 %s 이면 단어는 남기고 sources 만 뺀다 (단어를 버리거나 그대로 옮기면 잡힘)", (_name, sources) => {
    expect(parseWords({ words: [{ ...good, sources }, { ...good, id: "w2" }] })).toEqual([good, { ...good, id: "w2" }]);
  });

  it("variants 는 글 배열이면 옮기고, 글이 아닌 것은 버리고, 비거나 배열이 아니면 칸을 만들지 않는다", () => {
    expect(parseWords({ words: [{ ...good, variants: ["갓생러", "갓생하다"] }] })).toEqual([{ ...good, variants: ["갓생러", "갓생하다"] }]);
    expect(parseWords({ words: [{ ...good, variants: ["갓생러", 3] }] })).toEqual([{ ...good, variants: ["갓생러"] }]);
    for (const variants of [[], [3], "갓생러", null]) expect(parseWords({ words: [{ ...good, variants }] })).toEqual([good]);
  });

  it("모르는 필드는 옮기지 않는다", () => {
    expect(parseWords({ words: [{ ...good, extra: "x" }] })).toEqual([good]);
  });
});

describe("isWholeWordFile", () => {
  it("count 가 words 길이와 같으면 참 (낱개 단어 모양은 보지 않는다)", () => {
    expect(isWholeWordFile({ locale: "ko-KR", count: 2, words: [good, { id: 1 }] })).toBe(true);
    expect(isWholeWordFile({ count: 0, words: [] })).toBe(true);
  });

  it.each([{ count: 3, words: [good] }, { words: [good] }, { count: "1", words: [good] }, { count: 1, words: "x" }, null, [good]])("잘렸거나 count 가 없으면 거짓: %j", (body) => {
    expect(isWholeWordFile(body)).toBe(false);
  });
});
