import { describe, expect, it } from "vitest";
import type { Word } from "../../../quiz-core/types";
import { WORD_COPY, sourceLinks, variantLine, wordShare } from "./wordContentModel";

const word: Word = { id: "gatsaeng", word: "갓생", meaning: "부지런하고 계획적으로 사는 삶", examples: ["갓생 살자"], addedAt: "2026-12-01" };

describe("WORD_COPY", () => {
  it("칸 이름 · 버튼 글 · 출처 줄의 힌트", () => {
    expect(WORD_COPY).toEqual({ sources: "출처", share: "공유하기", sourceHint: "브라우저에서 열어요", variants: "이렇게도 써요" });
  });
});

describe("variantLine", () => {
  it("변형이 없으면 null(화면에 「이렇게도 써요」 줄이 없다)", () => {
    expect(variantLine(word)).toBeNull();
    expect(variantLine({ ...word, variants: [] })).toBeNull();
  });
  it("변형을 적힌 순서대로 「 · 」로 잇는다", () => {
    expect(variantLine({ ...word, variants: ["갓생러", "갓생하다"] })).toBe("갓생러 · 갓생하다");
  });
});

describe("sourceLinks", () => {
  it("출처가 없으면 빈 목록(화면에 「출처」 칸이 없다)", () => {
    expect(sourceLinks(word)).toEqual([]);
    expect(sourceLinks({ ...word, sources: [] })).toEqual([]);
  });

  it("주소마다 한 줄, 적힌 순서대로. 사이트 이름은 호스트이고 주소는 그대로 연다", () => {
    const sources = ["https://ko.wikipedia.org/wiki/%EA%B0%93", "https://example.org/a?b=1#c"];
    expect(sourceLinks({ ...word, sources })).toEqual([
      { url: sources[0], site: "ko.wikipedia.org" },
      { url: sources[1], site: "example.org" },
    ]);
  });

  it("사이트 이름은 맨 앞의 www. 만 빼고, 소문자로, 포트 없이 (www. 를 안 빼거나 아무 데서나 빼면 잡힘)", () => {
    const sources = ["https://www.Example.com:8443/x", "https://wwwx.example.com/", "https://m.www.example.com/", "https://www.example.co.kr"];
    expect(sourceLinks({ ...word, sources }).map((s) => s.site)).toEqual(["example.com", "wwwx.example.com", "m.www.example.com", "example.co.kr"]);
  });
});

describe("wordShare", () => {
  it("제목은 단어, 글은 「단어: 뜻」, 주소는 웹 단어 페이지(웹의 공유하기와 같은 모양)", () => {
    expect(wordShare(word, "https://quiz.example.com")).toEqual({
      title: "갓생",
      text: "갓생: 부지런하고 계획적으로 사는 삶",
      url: "https://quiz.example.com/w/gatsaeng",
    });
  });

  it("주소의 출처는 부르는 쪽이 준 것(EXPO_PUBLIC_WEB_URL 의 출처)", () => {
    expect(wordShare(word, "http://localhost:4183").url).toBe("http://localhost:4183/w/gatsaeng");
  });
});
