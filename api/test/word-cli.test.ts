// 단어 명령(tools/words)을 진짜 관리 API 처리기와 D1 에 물려 본다. 네트워크 없이 fetch 를 Worker 의 fetch 로 바로 잇는다.
import { env, exports } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import type { Word } from "../../registry/word-rules";
import { runCli } from "../../tools/words/run";
import { BASE, clearWords, listWords, sampleWord } from "./words-kit";

/** 파일에 적는 단어. 명령이 채우는 칸(status · addedBy · addedAt)은 비운다. */
const input = (o: Partial<Word> = {}): Partial<Word> => {
  const word: Partial<Word> = sampleWord(o);
  delete word.status;
  delete word.addedBy;
  delete word.addedAt;
  return word;
};
const jmt = { id: "jmt", word: "존맛", meaning: "정말 맛있다", examples: ["여기 존맛이야", "존맛 탱구리"] };

async function word(argv: string[], files: Record<string, string> = {}, token = env.ADMIN_TOKEN, now = "2026-11-29T16:00:00Z") {
  const lines: string[] = [];
  const code = await runCli(argv, {
    fetch: (input, init) => exports.default.fetch(new Request(input, init)),
    env: { YK_BASE: BASE, YK_ADMIN_TOKEN: token },
    home: "/nowhere",
    readText: async (path) => {
      if (!Object.hasOwn(files, path)) throw new Error(`없는 파일: ${path}`);
      return files[path];
    },
    now: () => Date.parse(now),
    out: (line) => lines.push(line),
    err: (line) => lines.push(line),
  });
  return { code, output: lines.join("\n") };
}

beforeEach(async () => {
  await clearWords();
});

describe("단어 명령 → 관리 API → D1", () => {
  it("add 는 초안으로 넣고, publish 는 게시하고, retire 는 내린다", async () => {
    const added = await word(["add", "new.json"], { "new.json": JSON.stringify([input(), input(jmt)]) });
    expect(added.code, added.output).toBe(0);
    expect(added.output).toContain("초안으로 넣음 gatsaeng 갓생");
    expect(await listWords("draft")).toEqual([
      sampleWord({ status: "draft", addedAt: "2026-11-30" }),
      sampleWord({ ...jmt, status: "draft", addedAt: "2026-11-30" }),
    ]);

    const listed = await word(["list", "--status", "draft"]);
    expect(listed.code).toBe(0);
    expect(listed.output).toContain("jmt  draft  존맛  정말 맛있다");

    const published = await word(["publish", "gatsaeng", "jmt"]);
    expect(published.code, published.output).toBe(0);
    expect(published.output).toContain("게시함 2개");
    expect((await listWords("active")).map((w) => w.id)).toEqual(["gatsaeng", "jmt"]);

    const retired = await word(["retire", "jmt", "nope"]);
    expect(retired.code).toBe(1);
    expect(retired.output).toContain("nope");
    expect((await listWords("retired")).map((w) => w.id)).toEqual(["jmt"]);
  });

  it("있던 단어를 다른 날 다시 add 하면 내용만 바뀌고, 게시 상태 · 넣은 날 · 넣은 쪽은 그대로다", async () => {
    await word(["add", "w.json"], { "w.json": JSON.stringify(input()) });
    await word(["publish", "gatsaeng"]);
    const later = "2026-12-20T03:00:00Z";
    const again = await word(["add", "w.json"], { "w.json": JSON.stringify(input({ meaning: "계획적으로 부지런하게 사는 삶" })) }, env.ADMIN_TOKEN, later);
    expect(again.code, again.output).toBe(0);
    expect(again.output).toContain("내용만 바꿈 gatsaeng 갓생");
    expect(await listWords("all")).toEqual([sampleWord({ meaning: "계획적으로 부지런하게 사는 삶", addedAt: "2026-11-30", status: "active" })]);
  });

  it("제보로 들어온 단어를 고쳐 넣어도 addedBy 는 report 로 남는다", async () => {
    await word(["add", "r.json"], { "r.json": JSON.stringify({ ...input(), addedBy: "report" }) });
    const again = await word(["add", "w.json"], { "w.json": JSON.stringify(input({ meaning: "계획적으로 부지런하게 사는 삶" })) }, env.ADMIN_TOKEN, "2026-12-20T03:00:00Z");
    expect(again.code, again.output).toBe(0);
    expect(await listWords("all")).toEqual([
      sampleWord({ meaning: "계획적으로 부지런하게 사는 삶", addedAt: "2026-11-30", addedBy: "report", status: "draft" }),
    ]);
  });

  it("서버에 같은 말이 다른 아이디로 있으면 한 단어도 보내지 않는다", async () => {
    await word(["add", "w.json"], { "w.json": JSON.stringify(input()) });
    await word(["retire", "gatsaeng"]);
    const dup = await word(["add", "b.json"], { "b.json": JSON.stringify([input(jmt), input({ id: "gat-2", word: " 갓 생" })]) });
    expect(dup.code).toBe(1);
    expect(dup.output).toContain("gat-2");
    expect(dup.output).toContain("gatsaeng");
    expect((await listWords("all")).map((w) => w.id)).toEqual(["gatsaeng"]);
  });

  it("규칙에 걸리는 단어가 있으면 한 단어도 보내지 않는다", async () => {
    const bad = input({ id: "bad-one", word: "갑분싸", examples: ["아무 말", "갑분싸 됐다"], sources: ["https://dict.example/a", "https://dict.example/b"] });
    const r = await word(["add", "b.json"], { "b.json": JSON.stringify([input(jmt), bad]) });
    expect(r.code).toBe(1);
    expect(r.output).toContain("[출처]");
    expect(r.output).toContain("[퀴즈]");
    expect(await listWords("all")).toEqual([]);
  });

  it("토큰이 틀리면 401 을 알리고, 토큰은 출력에 없다", async () => {
    const r = await word(["add", "w.json"], { "w.json": JSON.stringify(input()) }, "wrong-admin-token");
    expect(r.code).toBe(1);
    expect(r.output).toContain("401");
    expect(r.output).not.toContain("wrong-admin-token");
    expect(r.output).not.toContain(env.ADMIN_TOKEN);
    expect(r.output).not.toContain(BASE);
    expect(await listWords("all")).toEqual([]);
  });
});
