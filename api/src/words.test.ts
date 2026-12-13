import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BASE, clearWords, putWord, sampleWord, setStatus } from "../test/words-kit";
import { WEAK_ETAG, matchesEtag } from "./etag";
import { readPublicWord, readPublicWords, wordsResponse } from "./words";

const CACHE_CONTROL = "public, max-age=0, must-revalidate";

const fetchWords = (headers: Record<string, string> = {}, e: Env = env) =>
  wordsResponse(new Request(`${BASE}/words.ko-KR.json`, { headers }), e, "ko-KR");

type Body = { locale: string; count: number; words: Record<string, unknown>[] };
const body = async (headers: Record<string, string> = {}) => (await fetchWords(headers)).json<Body>();

const publish = async (...ids: string[]) => expect((await setStatus(ids, "active")).status).toBe(200);

beforeEach(async () => {
  await clearWords();
});
afterEach(() => vi.restoreAllMocks());

describe("GET /words.<로케일>.json", () => {
  it("단어가 0개면 200 { locale, count: 0, words: [] } 이고 캐시 머리말 · 약한 ETag 가 붙는다", async () => {
    const res = await fetchWords();
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toContain("application/json");
    expect(res.headers.get("Cache-Control")).toBe(CACHE_CONTROL);
    expect(res.headers.get("ETag")).toMatch(WEAK_ETAG);
    expect(await res.json()).toEqual({ locale: "ko-KR", count: 0, words: [] });
  });

  it("초안은 공개 응답에 없다", async () => {
    expect((await putWord(sampleWord())).status).toBe(201);
    expect(await body()).toEqual({ locale: "ko-KR", count: 0, words: [] });
  });

  it("게시하면 공개 칸만 나온다", async () => {
    await putWord(sampleWord());
    await publish("gatsaeng");
    const w = sampleWord();
    expect(await body()).toEqual({
      locale: "ko-KR",
      count: 1,
      words: [{ id: w.id, word: w.word, meaning: w.meaning, examples: w.examples, origin: w.origin, funnyWrong: w.funnyWrong, addedAt: w.addedAt, sources: w.sources }],
    });
  });

  it("출처는 DB 에 적힌 주소 그대로, 적힌 순서대로 나간다(앱의 단어 화면이 그린다)", async () => {
    const sources = ["https://ko.wikipedia.org/wiki/%EA%B0%93%EC%83%9D", "https://www.example.com/b?x=1", "https://example.org/c"];
    await putWord(sampleWord({ sources }));
    await publish("gatsaeng");
    expect((await body()).words[0].sources).toEqual(sources);
    expect((await readPublicWords(env, "ko-KR"))[0].sources).toEqual(sources);
  });

  it("출처가 실려도 초안 · 은퇴 단어는 나가지 않는다", async () => {
    await putWord(sampleWord({ id: "draft-word", word: "초안말", examples: ["초안말 하나", "초안말 둘"] }));
    await putWord(sampleWord({ id: "gone-word", word: "은퇴말", examples: ["은퇴말 하나", "은퇴말 둘"] }));
    await putWord(sampleWord());
    await publish("gone-word", "gatsaeng");
    expect((await setStatus(["gone-word"], "retired")).status).toBe(200);
    const { words } = await body();
    expect(words.map((w) => w.id)).toEqual(["gatsaeng"]);
    expect(JSON.stringify(words)).not.toMatch(/초안말|은퇴말/);
  });

  it("변형이 있으면 variants 칸이 나가고, 없으면 칸이 없다(변형 없는 단어의 응답은 전과 같다)", async () => {
    await putWord(sampleWord({ variants: ["갓생러", "갓생하다"] }));
    await putWord(sampleWord({ id: "jmt", word: "존맛", examples: ["존맛 탱", "존맛 이다"] }));
    await publish("gatsaeng", "jmt");
    const [gat, jmt] = (await body()).words;
    expect(gat.variants).toEqual(["갓생러", "갓생하다"]);
    expect(Object.keys(jmt)).not.toContain("variants");
    expect((await readPublicWord(env, "ko-KR", "gatsaeng"))?.variants).toEqual(["갓생러", "갓생하다"]);
  });

  it("유래가 없는 단어는 origin 칸이 없다", async () => {
    const w = sampleWord();
    delete w.origin;
    await putWord(w);
    await publish("gatsaeng");
    expect(Object.keys((await body()).words[0])).not.toContain("origin");
  });

  it("은퇴시키면 사라진다", async () => {
    await putWord(sampleWord());
    await publish("gatsaeng");
    expect((await setStatus(["gatsaeng"], "retired")).status).toBe(200);
    expect((await body()).count).toBe(0);
  });

  it("count 는 게시된 수이고 id 순이다. 다른 로케일과 초안은 섞이지 않는다", async () => {
    for (const [id, word] of [["c-word", "씨앗"], ["a-word", "에이스"], ["b-word", "비상"]]) {
      await putWord(sampleWord({ id, word, examples: [`${word} 하나`, `${word} 둘`] }));
    }
    await putWord(sampleWord({ id: "d-word", word: "디저트", examples: ["디저트 하나", "디저트 둘"] }));
    await putWord(sampleWord({ id: "e-word", locale: "en-US", word: "yolo", examples: ["yolo one", "yolo two"] }));
    await publish("c-word", "a-word", "b-word");
    await setStatus(["e-word"], "active", "en-US");
    const { count, words } = await body();
    expect(count).toBe(3);
    expect(words.map((w) => w.id)).toEqual(["a-word", "b-word", "c-word"]);
    expect((await readPublicWords(env, "en-US")).map((w) => w.id)).toEqual(["e-word"]);
  });

  it("If-None-Match 가 ETag 와 같으면 빈 본문의 304, 단어가 바뀌면 ETag 가 바뀐다", async () => {
    await putWord(sampleWord());
    await publish("gatsaeng");
    const first = await fetchWords();
    const etag = first.headers.get("ETag");
    if (etag === null) throw new Error("ETag 가 없어요");

    const again = await fetchWords({ "If-None-Match": etag });
    expect(again.status).toBe(304);
    expect(again.headers.get("ETag")).toBe(etag);
    expect(again.headers.get("Cache-Control")).toBe(CACHE_CONTROL);
    expect(await again.text()).toBe("");
    expect((await fetchWords({ "If-None-Match": `W/"0000000000000000", ${etag}` })).status).toBe(304);

    expect((await putWord(sampleWord({ meaning: "계획적으로 부지런하게 사는 삶" }))).status).toBe(200);
    const changed = await fetchWords({ "If-None-Match": etag });
    expect(changed.status).toBe(200);
    expect(changed.headers.get("ETag")).not.toBe(etag);
    expect((await changed.json<Body>()).words[0].meaning).toBe("계획적으로 부지런하게 사는 삶");
  });

  it("SQL 로 읽히는 글자가 든 단어도 그대로 저장되고 표가 남는다", async () => {
    const word = "'; DROP TABLE words;--";
    expect((await putWord(sampleWord({ id: "sql", word, meaning: "따옴표가 든 말", examples: [`${word} 하나`, `둘 ${word}`] }))).status).toBe(201);
    await publish("sql");
    expect((await body()).words.map((w) => w.word)).toEqual([word]);
    const table = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'words'").first<{ name: string }>();
    expect(table?.name).toBe("words");
  });

  it("If-None-Match 비교는 쉼표 목록과 W/ 를 받아 준다(가장자리 캐시와 같은 판정)", () => {
    expect(matchesEtag(null, 'W/"a"')).toBe(false);
    expect(matchesEtag('"a"', 'W/"a"')).toBe(true);
    expect(matchesEtag('W/"b", W/"a"', 'W/"a"')).toBe(true);
    expect(matchesEtag('W/"b"', 'W/"a"')).toBe(false);
  });

  it("DB 가 실패하면 503 UNAVAILABLE 이고 캐시하지 않는다", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const broken = { ...env, DB: { prepare: () => { throw new Error("D1 down"); } } } as unknown as Env;
    const res = await fetchWords({}, broken);
    expect(res.status).toBe(503);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({ code: "UNAVAILABLE" });
  });
});

describe("readPublicWord — 단어 페이지 한 장의 단어", () => {
  it("게시된 단어는 공개 칸과 출처를 준다", async () => {
    await putWord(sampleWord());
    await publish("gatsaeng");
    const w = sampleWord();
    expect(await readPublicWord(env, "ko-KR", "gatsaeng")).toEqual({
      id: w.id, word: w.word, meaning: w.meaning, examples: w.examples, origin: w.origin, funnyWrong: w.funnyWrong, addedAt: w.addedAt, sources: w.sources,
    });
  });

  it("초안 · 은퇴 · 없는 아이디 · 다른 로케일은 null", async () => {
    await putWord(sampleWord());
    expect(await readPublicWord(env, "ko-KR", "gatsaeng")).toBeNull();
    await publish("gatsaeng");
    expect(await readPublicWord(env, "en-US", "gatsaeng")).toBeNull();
    expect(await readPublicWord(env, "ko-KR", "nope")).toBeNull();
    expect((await setStatus(["gatsaeng"], "retired")).status).toBe(200);
    expect(await readPublicWord(env, "ko-KR", "gatsaeng")).toBeNull();
  });

  it("DB 가 실패하면 던진다(페이지가 오류 화면으로 간다)", async () => {
    const broken = { ...env, DB: { prepare: () => { throw new Error("D1 down"); } } } as unknown as Env;
    await expect(readPublicWord(broken, "ko-KR", "gatsaeng")).rejects.toThrow("D1 down");
  });
});
