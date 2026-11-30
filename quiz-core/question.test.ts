import { describe, expect, it } from "vitest";
import { makeQuestion } from "./question";
import { seededRng } from "./rng";
import type { Word } from "./types";

function word(i: number, extra: Partial<Word> = {}): Word {
  return { id: `w${i}`, word: `단어${i}`, meaning: `뜻${i}`, examples: [], addedAt: "2026-01-01", ...extra };
}

const pool = (n: number) => Array.from({ length: n }, (_, i) => word(i));

describe("makeQuestion — 문제 만들기", () => {
  it("prompt 는 단어, 보기 4개는 뜻, 정답은 그 단어의 뜻", () => {
    const q = makeQuestion(word(0), pool(10), { rng: seededRng("a"), funnyWrong: false });
    expect(q).toStrictEqual({
      wordId: "w0",
      prompt: "단어0",
      choices: q.choices,
      answerIndex: q.answerIndex,
      hasFunnyWrong: false,
    });
    expect(q.choices).toHaveLength(4);
    expect(q.choices.every((c) => /^뜻\d$/.test(c))).toBe(true);
    expect(q.choices[q.answerIndex]).toBe("뜻0");
  });

  it("보기는 서로 다르고 정답은 한 번만 나온다", () => {
    for (const seed of ["a", "b", "c", "d"]) {
      const q = makeQuestion(word(0), pool(10), { rng: seededRng(seed), funnyWrong: false });
      expect(new Set(q.choices).size).toBe(q.choices.length);
      expect(q.choices.filter((c) => c === "뜻0")).toHaveLength(1);
    }
  });

  it("같은 뜻을 가진 다른 단어가 있어도 보기가 겹치지 않는다", () => {
    const words = [word(0), word(1, { meaning: "뜻0" }), word(2, { meaning: "뜻2" }), word(3, { meaning: "뜻2" }), word(4)];
    for (const seed of ["a", "b", "c", "d"]) {
      const q = makeQuestion(words[0]!, words, { rng: seededRng(seed), funnyWrong: false });
      expect(new Set(q.choices).size).toBe(q.choices.length);
      expect(q.choices.filter((c) => c === "뜻0")).toHaveLength(1);
    }
  });

  it("같은 단어 글자의 다른 항목은 보기에 나오지 않는다", () => {
    const words = [word(0), word(1, { word: "단어0" }), word(2), word(3), word(4)];
    for (const seed of ["a", "b", "c", "d", "e", "f"]) {
      const q = makeQuestion(words[0]!, words, { rng: seededRng(seed), funnyWrong: false });
      expect(q.choices).not.toContain("뜻1");
      expect(q.choices[q.answerIndex]).toBe("뜻0");
    }
  });

  it("정답 위치는 rng 가 정한다", () => {
    const positions = new Set(
      ["a", "b", "c", "d", "e", "f", "g", "h"].map(
        (seed) => makeQuestion(word(0), pool(10), { rng: seededRng(seed), funnyWrong: false }).answerIndex,
      ),
    );
    expect(positions.size).toBeGreaterThan(1);
  });

  it("funnyWrong true 면 오답 하나가 웃긴 문구", () => {
    const target = word(0, { funnyWrong: ["외계어 인사"] });
    const q = makeQuestion(target, pool(10), { rng: seededRng("a"), funnyWrong: true });
    expect(q.choices).toContain("외계어 인사");
    expect(q.hasFunnyWrong).toBe(true);
    expect(q.choices).toHaveLength(4);
    expect(q.choices[q.answerIndex]).toBe("뜻0");
  });

  it("funnyWrong false 면 쓰지 않는다", () => {
    const target = word(0, { funnyWrong: ["외계어 인사"] });
    const q = makeQuestion(target, pool(10), { rng: seededRng("a"), funnyWrong: false });
    expect(q.choices).not.toContain("외계어 인사");
    expect(q.hasFunnyWrong).toBe(false);
  });

  it("웃긴 오답이 여럿이어도 보기에는 하나만 넣는다", () => {
    const funny = ["외계어 인사", "고양이 말", "생맥주"];
    const target = word(0, { funnyWrong: funny });
    for (const seed of ["a", "b", "c", "d", "e", "f"]) {
      const q = makeQuestion(target, pool(10), { rng: seededRng(seed), funnyWrong: true });
      expect(q.choices.filter((c) => funny.includes(c))).toHaveLength(1);
      expect(q.choices).toHaveLength(4);
    }
  });

  it("funnyWrong 이 정답과 같으면 쓰지 않고 보기는 겹치지 않는다", () => {
    const dropped = makeQuestion(word(0, { funnyWrong: ["뜻0"] }), pool(10), { rng: seededRng("a"), funnyWrong: true });
    expect(dropped.hasFunnyWrong).toBe(false);
    expect(new Set(dropped.choices).size).toBe(dropped.choices.length);
    expect(dropped.choices.filter((c) => c === "뜻0")).toHaveLength(1);

    const used = makeQuestion(word(0, { funnyWrong: ["뜻0", "뜻1"] }), pool(10), { rng: seededRng("a"), funnyWrong: true });
    expect(used.hasFunnyWrong).toBe(true);
    expect(used.choices).toContain("뜻1");
    expect(used.choices.filter((c) => c === "뜻0")).toHaveLength(1);
  });

  it("다른 단어가 3개 미만이면 보기를 줄이고 던지지 않는다", () => {
    const q = makeQuestion(word(0), [word(0), word(1)], { rng: seededRng("a"), funnyWrong: false });
    expect(q.choices).toHaveLength(2);
    expect(q.choices[q.answerIndex]).toBe("뜻0");
    const alone = makeQuestion(word(0), [], { rng: seededRng("a"), funnyWrong: false });
    expect(alone.choices).toEqual(["뜻0"]);
    expect(alone.answerIndex).toBe(0);
  });
});
