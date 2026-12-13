import { describe, expect, test } from "vitest";
import { validateWordSchema } from "./schema";
import { sampleWord } from "./testkit";
import { checkWord, isWordLocale, normKey, parseWord, platformOf, type RuleProblem, type Word } from "./word-rules";

// 서버(Worker)는 ajv 를 못 돌려 손으로 같은 판정을 한다. 이 표가 스키마와 손 검사를 맞대어, 한쪽만 바뀌면 빨개진다.
const without = (key: keyof Word) => {
  const w: Record<string, unknown> = { ...sampleWord() };
  delete w[key];
  return w;
};
const PARITY: [string, unknown, boolean][] = [
  ["맞는 단어", sampleWord(), true],
  ["초안 상태", sampleWord({ status: "draft" }), true],
  ["은퇴 상태", sampleWord({ status: "retired" }), true],
  ["유래가 없어도 된다", without("origin"), true],
  ["변형이 있어도 된다", sampleWord({ variants: ["갓생러", "갓생하다"] }), true],
  ["변형 5개", sampleWord({ variants: ["가1", "가2", "가3", "가4", "가5"] }), true],
  ["id 40자", sampleWord({ id: "a".repeat(40) }), true],
  ["이모지 30개(코드 포인트로 센다)", sampleWord({ word: "😀".repeat(30) }), true],
  ["이모지 이음 글자(ZWJ)", sampleWord({ examples: ["갓생 👨\u200d👩\u200d👧", "갓생 살기"] }), true],
  ["윤년 2월 29일", sampleWord({ addedAt: "2024-02-29" }), true],
  ["출처 6개", sampleWord({ sources: ["https://a.com/1", "https://b.com/2", "https://c.com/3", "https://d.com/4", "https://e.com/5", "https://f.com/6"] }), true],
  ["자동 수집 · 제보", sampleWord({ addedBy: "auto" }), true],
  ["SQL 처럼 읽히는 글자", sampleWord({ meaning: "'; DROP TABLE words;--" }), true],
  ["객체가 아님(null)", null, false],
  ["객체가 아님(배열)", [sampleWord()], false],
  ["객체가 아님(글)", "갓생", false],
  ["뜻이 빠짐", without("meaning"), false],
  ["상태가 빠짐", without("status"), false],
  ["모르는 칸", { ...sampleWord(), extra: 1 }, false],
  ["kind 가 word 가 아님", { ...sampleWord(), kind: "phrase" }, false],
  ["id 에 대문자", sampleWord({ id: "Gat" }), false],
  ["id 41자", sampleWord({ id: "a".repeat(41) }), false],
  ["id 가 숫자", { ...sampleWord(), id: 7 }, false],
  ["로케일 모양", sampleWord({ locale: "ko-kr" }), false],
  ["말이 빈 글", sampleWord({ word: "" }), false],
  ["이모지 31개", sampleWord({ word: "😀".repeat(31) }), false],
  ["뜻이 공백만", sampleWord({ meaning: "   " }), false],
  ["뜻 1자", sampleWord({ meaning: "삶" }), false],
  ["방향 뒤집는 글자", sampleWord({ word: "킹\u202e받네" }), false],
  ["예문의 제어 글자", sampleWord({ examples: ["갓생\u0007", "갓생 살기"] }), false],
  ["예문 1개", sampleWord({ examples: ["갓생 살기"] }), false],
  ["예문 6개", sampleWord({ examples: Array.from({ length: 6 }, (_, i) => `갓생 ${i}`) }), false],
  ["예문에 글이 아닌 것", { ...sampleWord(), examples: ["갓생 살기", 3] }, false],
  ["유래가 공백만", sampleWord({ origin: "  " }), false],
  ["유래 81자", sampleWord({ origin: "가".repeat(81) }), false],
  ["변형 0개(비면 칸을 안 적는다)", sampleWord({ variants: [] }), false],
  ["변형 6개", sampleWord({ variants: ["가1", "가2", "가3", "가4", "가5", "가6"] }), false],
  ["변형 31자", sampleWord({ variants: ["가".repeat(31)] }), false],
  ["변형이 공백만", sampleWord({ variants: ["  "] }), false],
  ["변형에 글이 아닌 것", { ...sampleWord(), variants: [3] }, false],
  ["웃긴 오답 0개", sampleWord({ funnyWrong: [] }), false],
  ["웃긴 오답 4개", sampleWord({ funnyWrong: ["가", "나", "다", "라"] }), false],
  ["출처 1개", sampleWord({ sources: ["https://a.com/1"] }), false],
  ["출처 7개", sampleWord({ sources: Array.from({ length: 7 }, (_, i) => `https://s${i}.com/`) }), false],
  ["http 출처", sampleWord({ sources: ["http://a.com/1", "https://b.com/2"] }), false],
  ["mailto 출처", sampleWord({ sources: ["mailto:kim@naver.com", "https://b.com/2"] }), false],
  ["띄어쓰기 든 출처", sampleWord({ sources: ["https://a.com/x y", "https://b.com/2"] }), false],
  ["등록한 쪽이 모르는 값", { ...sampleWord(), addedBy: "bot" }, false],
  ["없는 날짜", sampleWord({ addedAt: "2026-02-30" }), false],
  ["날짜 모양", sampleWord({ addedAt: "2026-1-1" }), false],
  ["모르는 상태", { ...sampleWord(), status: "deleted" }, false],
];

describe("parseWord 는 schema/word.schema.json 과 같은 판정을 한다", () => {
  test.each(PARITY)("%s", (_, data, expected) => {
    expect(validateWordSchema(data).ok).toBe(expected);
    const parsed = parseWord(data);
    expect(parsed.ok).toBe(expected);
    if (!parsed.ok) expect(parsed.problems.every((p) => p.rule === "형식")).toBe(true);
  });

  test("통과하면 스키마에 있는 칸만 담아 돌려준다", () => {
    const parsed = parseWord(sampleWord());
    expect(parsed).toEqual({ ok: true, word: sampleWord() });
  });

  test("틀린 칸마다 이름을 적어 돌려준다", () => {
    const parsed = parseWord({ ...sampleWord(), meaning: "삶", extra: 1 });
    expect(parsed.ok).toBe(false);
    if (parsed.ok) return;
    const messages = parsed.problems.map((p) => p.message).join("\n");
    expect(messages).toContain("meaning");
    expect(messages).toContain("extra");
  });
});

const problems = (o: Partial<Word>, banned: string[] = []): RuleProblem[] => checkWord(sampleWord(o), banned);
const rules = (o: Partial<Word>, banned: string[] = []) => problems(o, banned).map((p) => p.rule);

describe("사람 · 제보 출처: 서로 다른 사이트의 https 주소 둘 이상", () => {
  test("같은 사이트 둘은 실패", () => {
    expect(rules({ sources: ["https://dict.example/a", "https://dict.example/b"] })).toEqual(["출처"]);
    expect(rules({ addedBy: "report", sources: ["https://news.example/a", "https://www.news.example/b"] })).toEqual(["출처"]);
  });
  test("다른 사이트 둘은 통과(플랫폼이 아니어도 된다)", () => {
    expect(problems({ sources: ["https://dict.example/a", "https://news.example/b"] })).toEqual([]);
    expect(problems({ addedBy: "report", sources: ["https://dict.example/a", "https://news.example/b"] })).toEqual([]);
  });
  test("http 주소는 형식에서 실패한다", () => {
    expect(parseWord(sampleWord({ sources: ["http://dict.example/a", "https://news.example/b"] })).ok).toBe(false);
  });
  test("플랫폼의 계정 주소는 여전히 개인정보로 막는다", () => {
    expect(rules({ sources: ["https://www.youtube.com/@someone", "https://news.example/b"] })).toEqual(["개인정보"]);
  });
  test("어느 사이트든 /@계정 주소는 개인정보로 막는다", () => {
    expect(rules({ sources: ["https://www.threads.net/@kim_01", "https://news.example/b"] })).toEqual(["개인정보"]);
  });
  test("@ 를 %40 으로 적은 계정 주소도 개인정보로 막는다", () => {
    expect(rules({ sources: ["https://www.threads.net/%40kim_01", "https://news.example/b"] })).toEqual(["개인정보"]);
  });
  test("어느 사이트든 주소에 계정 정보(user:pass@)가 있으면 개인정보로 막는다", () => {
    expect(rules({ sources: ["https://kim:pw@blog.example/a", "https://news.example/b"] })).toEqual(["개인정보"]);
  });
  test("모르는 사이트의 평범한 글 주소는 통과", () => {
    expect(problems({ sources: ["https://blog.example/2026/11/gatsaeng", "https://news.example/b?id=3"] })).toEqual([]);
  });
});

describe("자동 수집 출처: 지금 규칙 그대로(유튜브 · 인스타그램 · 틱톡 가운데 서로 다른 둘, 콘텐츠 주소만)", () => {
  const auto = (sources: string[]) => problems({ addedBy: "auto", sources });
  test("서로 다른 플랫폼 둘이면 통과", () => {
    expect(auto(["https://www.youtube.com/watch?v=dQw4w9WgXcQ", "https://www.instagram.com/p/XYZ/"])).toEqual([]);
  });
  test("같은 플랫폼 둘은 실패", () => {
    expect(auto(["https://youtu.be/dQw4w9WgXcQ", "https://www.youtube.com/shorts/Ab-cd_1Ef2G"]).map((p) => p.rule)).toEqual(["출처"]);
  });
  test("허용 안 된 출처는 실패", () => {
    expect(auto(["https://youtu.be/dQw4w9WgXcQ", "https://x.com/kim_01"])[0].message).toContain("허용 안 된 출처");
    expect(auto(["https://a.com/x", "https://b.com/y"]).length).toBeGreaterThan(0);
  });
  test("계정 주소는 개인정보로 실패", () => {
    expect(auto(["https://www.youtube.com/@someone", "https://www.instagram.com/p/X/"]).map((p) => p.rule)).toEqual(["개인정보"]);
  });
});

describe("checkWord 의 나머지 규칙", () => {
  test("맞는 단어는 문제 없음", () => expect(problems({})).toEqual([]));
  test("금지어", () => expect(rules({ examples: ["욕1 들어간 갓생", "갓생 둘"] }, ["욕1"])).toEqual(["금지어"]));
  test("예문에 그 말이 없으면 퀴즈 문제", () => expect(rules({ examples: ["아무 말", "갓생 있음"] })).toEqual(["퀴즈"]));
  test("이메일은 개인정보", () => expect(rules({ examples: ["a.b@mail.com 갓생", "갓생"] })).toEqual(["개인정보"]));
  test("normKey 는 공백 · 보이지 않는 글자 · 전각 · 대소문자를 지운다", () => {
    expect(normKey(" 갓\u200b생 ")).toBe("갓생");
    expect(normKey("ＭＢＴＩ")).toBe("mbti");
    expect(normKey("갓생".normalize("NFD"))).toBe("갓생");
  });
});

test("isWordLocale 은 단어의 locale 칸과 같은 판정을 한다", () => {
  expect(isWordLocale("ko-KR")).toBe(true);
  for (const bad of ["ko-kr", "ko", "ko_KR", 7, undefined]) expect(isWordLocale(bad), String(bad)).toBe(false);
});

describe("규칙의 세부(금지어 · 퀴즈 · 개인정보 · 플랫폼)", () => {
  test("플랫폼 판별", () => {
    expect(platformOf("https://youtu.be/x")).toBe("youtube");
    expect(platformOf("https://m.youtube.com/watch?v=x")).toBe("youtube");
    expect(platformOf("https://www.tiktok.com/tag/abc")).toBe("tiktok");
    expect(platformOf("not a url")).toBe("invalid");
  });
  test("금지어: 보이지 않는 글자 · 전각으로 피하지 못한다", () => {
    expect(rules({ examples: ["욕\u200b1 갓생", "갓생"] }, ["욕1"])).toEqual(["금지어"]);
    expect(rules({ examples: ["ＦＵＣＫ 갓생", "갓생"] }, ["fuck"])).toEqual(["금지어"]);
  });
  test("금지어는 칸마다 따로 본다(칸 경계에서 우연히 생긴 말은 걸지 않는다)", () => {
    expect(problems({ examples: ["버스 출발 시 발표 연습 갓생", "갓생"] }, ["시발"])).toEqual([]);
    expect(problems({ meaning: "열심히 사는 병", examples: ["신나게 갓생", "갓생"] }, ["병신"])).toEqual([]);
  });
  test("웃긴 오답이 뜻과 같으면 퀴즈 문제", () => {
    expect(rules({ funnyWrong: ["부지런하고 계획적으로 사는 삶"] })).toEqual(["퀴즈"]);
  });
  test("뜻이 말 자체면 퀴즈 문제", () => expect(rules({ meaning: "갓생" })).toEqual(["퀴즈"]));
  test("변형: 말과 같거나(띄어쓰기 · 보이지 않는 글자 무시) 변형끼리 겹치면 퀴즈 문제", () => {
    expect(problems({ variants: ["갓생러", "갓생하다"] })).toEqual([]);
    expect(rules({ variants: ["갓 생"] })).toEqual(["퀴즈"]);
    expect(rules({ variants: ["갓생러", "갓생\u200b러"] })).toEqual(["퀴즈"]);
  });
  test("변형도 금지어 · 개인정보를 본다", () => {
    expect(rules({ variants: ["욕1생"] }, ["욕1"])).toEqual(["금지어"]);
    expect(rules({ variants: ["@kim_01"] })).toEqual(["개인정보"]);
  });
  test("-다 로 끝나는 말은 예문의 활용형(킹받네)도 받는다", () => {
    expect(problems({ word: "킹받다", examples: ["아 진짜 킹받네", "킹받아서 잠이 안 와"] })).toEqual([]);
    expect(rules({ word: "킹받다", examples: ["아 진짜 킹받네", "아무 말"] })).toEqual(["퀴즈"]);
  });
  test("@아이디는 영문자로 시작하는 것만, 전각 ＠ 도 잡는다", () => {
    expect(rules({ examples: ["@kim_01 갓생", "갓생"] })).toEqual(["개인정보"]);
    expect(rules({ examples: ["＠kim_01 갓생", "갓생"] })).toEqual(["개인정보"]);
    expect(problems({ examples: ["회의 @3pm 갓생", "갓생"] })).toEqual([]);
  });
  test("전화번호: 띄어 쓰거나 +82 · 전각으로 적어도 잡고, 연도 나열은 잡지 않는다", () => {
    expect(problems({ examples: ["2019 2020 2021 내내 갓생", "갓생"] })).toEqual([]);
    for (const p of ["010-1234-5678", "+82 10-1234-5678", "010 - 1234 - 5678", "０１０-１２３４-５６７８"]) {
      expect(rules({ examples: [`${p} 갓생`, "갓생"] }), p).toEqual(["개인정보"]);
    }
  });
  test("플랫폼 주소는 콘텐츠 주소 모양만 받는다(프로필 · 채널 주소는 개인정보)", () => {
    const bad = ["https://www.youtube.com/pewdiepie", "https://www.youtube.com/watchmojo", "https://www.youtube.com/watch", "https://www.youtube.com/watch?x=1", "https://youtu.be/short", "https://www.instagram.com/someone/"];
    for (const b of bad) expect(rules({ sources: [b, "https://news.example/a"] }), b).toEqual(["개인정보"]);
    const good = ["https://www.youtube.com/watch?v=dQw4w9WgXcQ", "https://www.youtube.com/shorts/Ab-cd_1Ef2G", "https://youtu.be/dQw4w9WgXcQ/", "https://www.instagram.com/p/X/"];
    for (const g of good) expect(problems({ sources: [g, "https://news.example/a"] }), g).toEqual([]);
  });
  test("플랫폼 주소에 계정 정보(userinfo)가 있으면 개인정보", () => {
    expect(rules({ sources: ["https://kim.chulsoo@youtu.be/dQw4w9WgXcQ", "https://www.instagram.com/p/X/"] })).toEqual(["개인정보"]);
  });
});
