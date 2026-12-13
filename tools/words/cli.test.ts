import { describe, expect, it } from "vitest";
import { sampleWord } from "../../registry/testkit";
import type { Word } from "../../registry/word-rules";
import { runCli, type CliDeps } from "./run";

const BASE = "https://yk.example";
const TOKEN = "s3cret-token";
const HOME = "/home/me";
const TOKEN_FILE = `${HOME}/.config/youngkk/admin-token`;
// 2026-11-29 16:00 UTC 는 서울로 11-30 01:00 이다. 오늘 날짜는 서울 날짜여야 한다.
const NOW = Date.parse("2026-11-29T16:00:00Z");

type Call = { method: string; origin: string; path: string; body: unknown };

/** 관리 API 를 흉내 내는 가짜 서버. 단어는 아이디로 담고, 보낸 요청을 적어 둔다. */
function fakeServer(initial: Word[] = []) {
  const words = new Map(initial.map((w) => [w.id, w]));
  const calls: Call[] = [];
  const fetch: typeof globalThis.fetch = async (input, init) => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    const text = await request.text();
    const body: unknown = text === "" ? undefined : JSON.parse(text);
    calls.push({ method: request.method, origin: url.origin, path: url.pathname, body });
    if (request.headers.get("Authorization") !== `Bearer ${TOKEN}`) return Response.json({ code: "UNAUTHORIZED" }, { status: 401 });
    if (request.method === "GET" && url.pathname === "/api/admin/words") {
      const status = url.searchParams.get("status");
      return Response.json({ words: [...words.values()].filter((w) => status === "all" || w.status === status) });
    }
    if (request.method === "PUT" && url.pathname === "/api/admin/words") {
      const word = (body as { word: Word }).word;
      const old = words.get(word.id);
      words.set(word.id, { ...word, status: old?.status ?? "draft" });
      return Response.json({ word: words.get(word.id) }, { status: old === undefined ? 201 : 200 });
    }
    if (request.method === "POST" && url.pathname === "/api/admin/words/status") {
      const { ids, status } = body as { ids: string[]; status: Word["status"] };
      let changed = 0;
      for (const id of ids) {
        const w = words.get(id);
        if (w !== undefined && w.status !== status) { words.set(id, { ...w, status }); changed += 1; }
      }
      return Response.json({ changed, missing: ids.filter((id) => !words.has(id)) });
    }
    return Response.json({ code: "NOT_FOUND" }, { status: 404 });
  };
  const puts = () => calls.filter((c) => c.method === "PUT");
  return { words, calls, puts, fetch };
}

type Setup = { files?: Record<string, string>; env?: Record<string, string>; server?: ReturnType<typeof fakeServer> };

async function run(argv: string[], { files = {}, env = { YK_BASE: BASE, YK_ADMIN_TOKEN: TOKEN }, server = fakeServer() }: Setup = {}) {
  const out: string[] = [];
  const err: string[] = [];
  const deps: CliDeps = {
    fetch: server.fetch,
    env,
    home: HOME,
    readText: async (path) => {
      if (!Object.hasOwn(files, path)) throw new Error(`ENOENT: no such file, open '${path}'`);
      return files[path];
    },
    now: () => NOW,
    out: (line) => out.push(line),
    err: (line) => err.push(line),
  };
  const code = await runCli(argv, deps);
  return { code, out: out.join("\n"), err: err.join("\n"), all: [...out, ...err].join("\n"), server };
}

/** 파일에 적는 단어. 기본값을 채우는 칸(status · addedBy · addedAt)은 비운다. */
const input = (o: Partial<Word> = {}): Partial<Word> => {
  const word: Partial<Word> = sampleWord(o);
  delete word.status;
  delete word.addedBy;
  delete word.addedAt;
  return word;
};
const jmt = { id: "jmt", word: "존맛", meaning: "정말 맛있다", examples: ["여기 존맛이야", "존맛 탱구리"] };

describe("add", () => {
  it("빈칸을 채워 초안으로 넣는다: status 는 draft, addedBy 는 human, addedAt 은 서울 날짜", async () => {
    const r = await run(["add", "w.json"], { files: { "w.json": JSON.stringify(input()) } });
    expect(r.code).toBe(0);
    expect(r.server.puts()).toHaveLength(1);
    expect(r.server.puts()[0].body).toEqual({ word: sampleWord({ status: "draft", addedBy: "human", addedAt: "2026-11-30" }) });
    expect(r.out).toContain("초안으로 넣음 gatsaeng 갓생");
  });

  it("적어 둔 addedBy · addedAt 은 그대로 보낸다", async () => {
    const r = await run(["add", "w.json"], { files: { "w.json": JSON.stringify({ ...input(), addedAt: "2026-11-01" }) } });
    expect(r.code).toBe(0);
    expect(r.server.puts()[0].body).toMatchObject({ word: { addedAt: "2026-11-01", addedBy: "human" } });
    const report = await run(["add", "r.json"], { files: { "r.json": JSON.stringify({ ...input(), addedBy: "report" }) } });
    expect(report.server.puts()[0].body).toMatchObject({ word: { addedBy: "report" } });
  });

  it("배열 파일은 단어마다 넣고, 파일 여럿도 받는다", async () => {
    const files = {
      "a.json": JSON.stringify([input(), input(jmt)]),
      "b.json": JSON.stringify(input({ id: "kingbatda", word: "킹받다", meaning: "몹시 화가 나다", examples: ["아 진짜 킹받네", "킹받아서 잠이 안 와"] })),
    };
    const r = await run(["add", "a.json", "b.json"], { files });
    expect(r.code).toBe(0);
    expect(r.server.puts().map((c) => (c.body as { word: Word }).word.id)).toEqual(["gatsaeng", "jmt", "kingbatda"]);
    expect(r.out).toContain("초안으로 넣음 jmt 존맛");
    expect(r.out).toContain("3개");
  });

  it("서버에 있는 아이디를 다른 날 다시 넣어도 addedAt · addedBy · status 는 서버의 값을 쓴다", async () => {
    const server = fakeServer([sampleWord({ addedAt: "2026-11-01", addedBy: "report", status: "active" })]);
    const r = await run(["add", "w.json"], { files: { "w.json": JSON.stringify(input({ meaning: "계획적으로 부지런하게 사는 삶" })) }, server });
    expect(r.code, r.all).toBe(0);
    expect(server.puts()[0].body).toEqual({
      word: sampleWord({ meaning: "계획적으로 부지런하게 사는 삶", addedAt: "2026-11-01", addedBy: "report", status: "active" }),
    });
  });

  it("같은 묶음에서도 서버에 없는 아이디만 기본값(draft · human · 오늘)을 받는다", async () => {
    const server = fakeServer([sampleWord({ addedAt: "2026-11-01", addedBy: "auto", status: "retired" })]);
    const r = await run(["add", "a.json"], { files: { "a.json": JSON.stringify([input(), input(jmt)]) }, server });
    expect(r.code, r.all).toBe(0);
    const sent = server.puts().map((c) => (c.body as { word: Word }).word);
    expect(sent[0]).toMatchObject({ id: "gatsaeng", addedAt: "2026-11-01", addedBy: "auto", status: "retired" });
    expect(sent[1]).toMatchObject({ id: "jmt", addedAt: "2026-11-30", addedBy: "human", status: "draft" });
  });

  it("서버의 목록을 받지 못하면 아무것도 보내지 않고 1", async () => {
    const server = fakeServer();
    const failing: typeof globalThis.fetch = async (input, init) => {
      const request = new Request(input, init);
      if (request.method === "GET") return Response.json({ code: "INTERNAL_ERROR" }, { status: 500 });
      return server.fetch(request);
    };
    const r = await run(["add", "w.json"], { files: { "w.json": JSON.stringify(input()) }, server: { ...server, fetch: failing } });
    expect(r.code).toBe(1);
    expect(r.all).toContain("500");
    expect(server.puts()).toHaveLength(0);
  });

  it("있던 아이디는 내용만 바꾼다고 알린다", async () => {
    const server = fakeServer([sampleWord({ status: "active" })]);
    const r = await run(["add", "w.json"], { files: { "w.json": JSON.stringify(input({ meaning: "계획적으로 부지런하게 사는 삶" })) }, server });
    expect(r.code).toBe(0);
    expect(r.out).toContain("내용만 바꿈 gatsaeng 갓생");
    expect(server.words.get("gatsaeng")?.status).toBe("active");
  });

  it("걸리는 단어가 하나라도 있으면 하나도 보내지 않고, 문제마다 파일 · 아이디 · 규칙 · 까닭을 적는다", async () => {
    const files = {
      "good.json": JSON.stringify(input(jmt)),
      "bad.json": JSON.stringify([input(), input({ id: "bad-one", word: "갑분싸", examples: ["아무 말", "갑분싸 됐다"], sources: ["https://dict.example/a", "https://dict.example/b"] })]),
    };
    const r = await run(["add", "good.json", "bad.json"], { files });
    expect(r.code).toBe(1);
    expect(r.server.puts()).toHaveLength(0);
    expect(r.all).toContain("bad.json#2");
    expect(r.all).toContain("bad-one");
    expect(r.all).toContain("[출처]");
    expect(r.all).toContain("[퀴즈]");
    expect(r.all).toContain("보내지 않았");
  });

  it("kind · locale 이 빠지면 짐작해 채우지 않고 형식 문제로 막는다", async () => {
    const word = input();
    delete word.kind;
    delete word.locale;
    const r = await run(["add", "w.json"], { files: { "w.json": JSON.stringify(word) } });
    expect(r.code).toBe(1);
    expect(r.server.puts()).toHaveLength(0);
    expect(r.all).toContain("kind");
    expect(r.all).toContain("locale");
  });

  it("JSON 이 아니거나 없는 파일도 문제로 적고 아무것도 보내지 않는다", async () => {
    const r = await run(["add", "ok.json", "broken.json", "missing.json"], { files: { "ok.json": JSON.stringify(input()), "broken.json": "{ nope" } });
    expect(r.code).toBe(1);
    expect(r.server.puts()).toHaveLength(0);
    expect(r.all).toContain("broken.json");
    expect(r.all).toContain("missing.json");
  });

  it("한 묶음 안에서 아이디가 겹치거나 같은 말(normKey)이 두 번 나오면 막는다", async () => {
    const sameId = await run(["add", "a.json"], { files: { "a.json": JSON.stringify([input(), input({ word: "갓생러", examples: ["갓생러 등장", "나는 갓생러"] })]) } });
    expect(sameId.code).toBe(1);
    expect(sameId.server.puts()).toHaveLength(0);
    expect(sameId.all).toContain("[중복]");

    const sameWord = await run(["add", "a.json"], { files: { "a.json": JSON.stringify([input(), input({ id: "gat-2", word: " 갓 생" })]) } });
    expect(sameWord.code).toBe(1);
    expect(sameWord.server.puts()).toHaveLength(0);
    expect(sameWord.all).toContain("gat-2");
    expect(sameWord.all).toContain("[중복]");
  });

  it("서버에 같은 말이 다른 아이디로 있으면(내린 단어도) 막는다. 목록은 한 번만 받는다", async () => {
    const server = fakeServer([sampleWord({ status: "retired" })]);
    const r = await run(["add", "a.json"], { files: { "a.json": JSON.stringify([input(jmt), input({ id: "gat-2", word: "갓생" })]) }, server });
    expect(r.code).toBe(1);
    expect(server.puts()).toHaveLength(0);
    expect(r.all).toContain("gat-2");
    expect(r.all).toContain("gatsaeng");
    expect(server.calls.filter((c) => c.method === "GET")).toHaveLength(1);
  });

  it("변형이 묶음 안 다른 단어의 말 · 변형과 겹치면 막는다(두 방향)", async () => {
    const gatReo = input({ id: "gatsaengreo", word: "갓생러", examples: ["갓생러 등장", "나는 갓생러"] });
    for (const words of [[input({ variants: ["갓생러"] }), gatReo], [gatReo, input({ variants: ["갓생러"] })], [input({ variants: ["갓생러"] }), input({ ...jmt, variants: ["갓 생러"] })]]) {
      const r = await run(["add", "a.json"], { files: { "a.json": JSON.stringify(words) } });
      expect(r.code, JSON.stringify(words.map((w) => w.id))).toBe(1);
      expect(r.server.puts()).toHaveLength(0);
      expect(r.all).toContain("[중복]");
      expect(r.all).toContain("아무것도 보내지 않았어요");
    }
  });

  it("변형이 서버의 다른 단어의 말 · 변형과 겹치면 막는다(두 방향, 같은 아이디는 괜찮다)", async () => {
    const withVariant = sampleWord({ status: "active", variants: ["갓생러"] });
    const cases: [Word[], unknown][] = [
      [[withVariant], input({ id: "gatsaengreo", word: "갓생러", examples: ["갓생러 등장", "나는 갓생러"] })],
      [[sampleWord({ id: "gatsaengreo", word: "갓생러", examples: ["갓생러 등장", "나는 갓생러"] })], input({ variants: ["갓생러"] })],
      [[withVariant], input({ ...jmt, variants: ["갓생러"] })],
    ];
    for (const [initial, word] of cases) {
      const server = fakeServer(initial);
      const r = await run(["add", "a.json"], { files: { "a.json": JSON.stringify([word]) }, server });
      expect(r.code).toBe(1);
      expect(server.puts()).toHaveLength(0);
      expect(r.all).toContain("[중복]");
    }
    const same = fakeServer([withVariant]);
    expect((await run(["add", "a.json"], { files: { "a.json": JSON.stringify([input({ variants: ["갓생러"] })]) }, server: same })).code).toBe(0);
  });

  it("서버가 거절하면 거기서 멈추고 1 로 끝난다", async () => {
    const server = fakeServer();
    let puts = 0;
    const reject: typeof globalThis.fetch = async (input, init) => {
      const request = new Request(input, init);
      if (request.method !== "PUT") return server.fetch(request);
      puts += 1;
      return Response.json({ code: "DUPLICATE", id: "other" }, { status: 409 });
    };
    const r = await run(["add", "a.json"], { files: { "a.json": JSON.stringify([input(), input(jmt)]) }, server: { ...server, fetch: reject } });
    expect(r.code).toBe(1);
    expect(r.all).toContain("409");
    expect(r.all).toContain("other");
    expect(puts).toBe(1);
  });

  it("파일이 없으면 사용법 오류(2)", async () => {
    expect((await run(["add"])).code).toBe(2);
  });
});

describe("list · publish · retire", () => {
  it("list 는 아이디 · 상태 · 말 · 뜻을 한 줄씩 적는다. 기본은 전부, --status 로 거른다", async () => {
    const server = fakeServer([sampleWord({ status: "draft" }), sampleWord({ id: "jmt", word: "존맛", meaning: "정말 맛있다", status: "active" })]);
    const all = await run(["list"], { server });
    expect(all.code).toBe(0);
    expect(all.out).toContain("gatsaeng  draft  갓생  부지런하고 계획적으로 사는 삶");
    expect(all.out).toContain("jmt  active  존맛  정말 맛있다");
    expect(server.calls[0].path).toBe("/api/admin/words");

    const drafts = await run(["list", "--status", "draft"], { server });
    expect(drafts.out).toContain("gatsaeng");
    expect(drafts.out).not.toContain("jmt");
  });

  it("list 의 --status 는 draft · active · retired · all 만", async () => {
    expect((await run(["list", "--status", "deleted"])).code).toBe(2);
  });

  it("publish 는 active 로, retire 는 retired 로 바꾸고 바뀐 수를 알린다", async () => {
    const server = fakeServer([sampleWord({ status: "draft" })]);
    const published = await run(["publish", "gatsaeng"], { server });
    expect(published.code).toBe(0);
    expect(server.calls.at(-1)?.body).toEqual({ locale: "ko-KR", ids: ["gatsaeng"], status: "active" });
    expect(published.out).toContain("1개");
    expect(server.words.get("gatsaeng")?.status).toBe("active");

    const retired = await run(["retire", "gatsaeng"], { server });
    expect(retired.code).toBe(0);
    expect(server.calls.at(-1)?.body).toEqual({ locale: "ko-KR", ids: ["gatsaeng"], status: "retired" });
  });

  it("없는 아이디가 있으면 적고 1 로 끝난다", async () => {
    const server = fakeServer([sampleWord({ status: "draft" })]);
    const r = await run(["publish", "gatsaeng", "nope"], { server });
    expect(r.code).toBe(1);
    expect(r.all).toContain("nope");
    expect(server.words.get("gatsaeng")?.status).toBe("active");
  });

  it("아이디가 없거나 아이디 모양이 아니면 사용법 오류(2)", async () => {
    expect((await run(["publish"])).code).toBe(2);
    expect((await run(["retire", "Not An Id"])).code).toBe(2);
  });
});

describe("설정", () => {
  it("--base 가 YK_BASE 보다 앞선다", async () => {
    const r = await run(["list", "--base", "http://localhost:3000"], { env: { YK_BASE: "https://wrong.example", YK_ADMIN_TOKEN: TOKEN } });
    expect(r.code).toBe(0);
    expect(r.server.calls.map((c) => c.origin)).toEqual(["http://localhost:3000"]);
  });

  it("값을 받는 옵션은 --옵션=값 으로도 쓴다", async () => {
    const server = fakeServer([sampleWord({ status: "draft" })]);
    const r = await run(["list", "--base=http://127.0.0.1:4173", "--status=draft", "--locale=ko-KR"], { env: { YK_ADMIN_TOKEN: TOKEN }, server });
    expect(r.code, r.all).toBe(0);
    expect(server.calls.map((c) => c.origin)).toEqual(["http://127.0.0.1:4173"]);
    expect(r.out).toContain("gatsaeng");
    const file = await run(["list", `--token-file=/tmp/t`], { env: { YK_BASE: BASE }, files: { "/tmp/t": TOKEN } });
    expect(file.code).toBe(0);
    expect((await run(["list", "--base="], { env: { YK_ADMIN_TOKEN: TOKEN } })).code).toBe(2);
  });

  it("모르는 옵션은 = 앞의 이름만 적는다(값에 든 서버 주소를 내지 않는다)", async () => {
    const r = await run(["list", "--bsae=https://secret-host.example"]);
    expect(r.code).toBe(2);
    expect(r.all).toContain("--bsae");
    expect(r.all).not.toContain("secret-host");
    const stray = await run(["list", "https://secret-host.example"]);
    expect(stray.code).toBe(2);
    expect(stray.all).not.toContain("secret-host");
  });

  it("서버 주소는 https, 또는 로컬의 http(localhost · 127.0.0.1)만. 경로 · 계정 정보가 든 주소도 받지 않는다", async () => {
    for (const base of ["http://localhost:3000", "http://127.0.0.1:4173", "https://yk.example/"]) {
      expect((await run(["list"], { env: { YK_BASE: base, YK_ADMIN_TOKEN: TOKEN } })).code, base).toBe(0);
    }
    for (const base of ["http://yk.example", "ftp://yk.example", "yk.example", "https://yk.example/api", "https://me:pw@yk.example", "https://yk.example/?x=1"]) {
      const r = await run(["list"], { env: { YK_BASE: base, YK_ADMIN_TOKEN: TOKEN } });
      expect(r.code, base).toBe(2);
      expect(r.server.calls, base).toHaveLength(0);
      expect(r.all, base).not.toContain(base);
    }
  });

  it("서버 주소가 없으면 2", async () => {
    expect((await run(["list"], { env: { YK_ADMIN_TOKEN: TOKEN } })).code).toBe(2);
  });

  it("토큰은 YK_ADMIN_TOKEN, 없으면 기본 토큰 파일(~/.config/youngkk/admin-token)", async () => {
    const r = await run(["list"], { env: { YK_BASE: BASE }, files: { [TOKEN_FILE]: `${TOKEN}\n` } });
    expect(r.code).toBe(0);
  });

  it("--token-file 을 주면 그 파일을 읽는다", async () => {
    const r = await run(["list", "--token-file", "/tmp/t"], { env: { YK_BASE: BASE, YK_ADMIN_TOKEN: "wrong" }, files: { "/tmp/t": TOKEN } });
    expect(r.code).toBe(0);
  });

  it("토큰을 찾지 못하거나 비었으면 2", async () => {
    expect((await run(["list"], { env: { YK_BASE: BASE } })).code).toBe(2);
    expect((await run(["list", "--token-file", "/tmp/t"], { env: { YK_BASE: BASE }, files: { "/tmp/t": " \n" } })).code).toBe(2);
  });

  it("모르는 명령 · 모르는 옵션 · 값 없는 옵션은 사용법을 보이고 2", async () => {
    for (const argv of [[], ["nope"], ["list", "--wat"], ["list", "--status"], ["add", "--base"]]) {
      const r = await run(argv);
      expect(r.code, argv.join(" ")).toBe(2);
      expect(r.all, argv.join(" ")).toContain("npm run word");
    }
  });

  it("--help 는 사용법을 보이고 0", async () => {
    const r = await run(["--help"]);
    expect(r.code).toBe(0);
    expect(r.out).toContain("npm run word -- add");
  });
});

describe("토큰과 서버 주소는 출력에 나오지 않는다", () => {
  const cases: [string, string[], Setup][] = [
    ["add 성공", ["add", "w.json"], { files: { "w.json": JSON.stringify(input()) } }],
    ["add 검사 실패", ["add", "w.json"], { files: { "w.json": JSON.stringify(input({ sources: ["https://a.example/1"] })) } }],
    ["list", ["list"], {}],
    ["publish 없는 아이디", ["publish", "nope"], {}],
    ["틀린 토큰", ["list"], { env: { YK_BASE: BASE, YK_ADMIN_TOKEN: "wrong-token-value" } }],
    ["틀린 토큰으로 add", ["add", "w.json"], { env: { YK_BASE: BASE, YK_ADMIN_TOKEN: "wrong-token-value" }, files: { "w.json": JSON.stringify(input()) } }],
  ];
  it.each(cases)("%s", async (_, argv, setup) => {
    const r = await run(argv, setup);
    expect(r.all).not.toContain(TOKEN);
    expect(r.all).not.toContain("wrong-token-value");
    expect(r.all).not.toContain(BASE);
    expect(r.all).not.toContain("yk.example");
  });

  it("틀린 토큰이면 401 을 알리고 1", async () => {
    const r = await run(["list"], { env: { YK_BASE: BASE, YK_ADMIN_TOKEN: "wrong-token-value" } });
    expect(r.code).toBe(1);
    expect(r.all).toContain("401");
  });
});
