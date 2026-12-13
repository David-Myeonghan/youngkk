import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import type { Word } from "../../registry/word-rules";
import { admin, BASE, clearWords, listWords, putWord, sampleWord, setStatus } from "../test/words-kit";
import { createHandler, routes } from "./index";
import { MAX_BODY_BYTES } from "./validate";

const ctx = { waitUntil() {}, passThroughOnException() {} } as unknown as ExecutionContext;

const ROUTES: { method: string; path: string; body?: unknown }[] = [
  { method: "GET", path: "/api/admin/words?locale=ko-KR&status=all" },
  { method: "PUT", path: "/api/admin/words", body: { word: sampleWord() } },
  { method: "POST", path: "/api/admin/words/status", body: { locale: "ko-KR", ids: ["gatsaeng"], status: "active" } },
];

beforeEach(async () => {
  await clearWords();
});

describe("관리 API 인증", () => {
  it("토큰이 없거나 틀리면 401 UNAUTHORIZED 이고 아무것도 바꾸지 않는다", async () => {
    for (const { method, path, body } of ROUTES) {
      for (const auth of [null, "Bearer wrong", "Bearer", `Basic ${env.ADMIN_TOKEN}`, env.ADMIN_TOKEN, `Bearer ${env.STATS_TOKEN}`]) {
        const res = await admin(path, { method, body, auth });
        expect(res.status, `${method} ${path} ${auth}`).toBe(401);
        expect(await res.json()).toEqual({ code: "UNAUTHORIZED" });
      }
    }
    expect(await listWords("all")).toEqual([]);
  });

  it("서버의 ADMIN_TOKEN 이 비었거나 없으면 어떤 값으로도 401", async () => {
    for (const ADMIN_TOKEN of ["", undefined]) {
      const handler = createHandler(routes);
      for (const { method, path, body } of ROUTES) {
        for (const auth of ["Bearer ", "Bearer", "Bearer undefined", `Bearer ${env.ADMIN_TOKEN}`]) {
          const res = await handler.fetch(
            new Request(`${BASE}${path}`, { method, headers: { Authorization: auth }, body: body === undefined ? undefined : JSON.stringify(body) }),
            { ...env, ADMIN_TOKEN } as unknown as Env,
            ctx,
          );
          expect(res.status, `${ADMIN_TOKEN} ${method} ${path} ${auth}`).toBe(401);
        }
      }
    }
  });

  it("다른 출처(Origin)에서 온 PUT · POST 는 맞는 토큰이어도 403", async () => {
    for (const { method, path, body } of ROUTES.filter((r) => r.method !== "GET")) {
      const res = await admin(path, { method, body, origin: "https://evil.example" });
      expect(res.status, `${method} ${path}`).toBe(403);
      expect(await res.json()).toEqual({ code: "FORBIDDEN_ORIGIN" });
    }
    expect(await listWords("all")).toEqual([]);
  });

  it("목록은 캐시하지 않는다", async () => {
    expect((await admin("/api/admin/words?locale=ko-KR&status=all")).headers.get("Cache-Control")).toBe("no-store");
  });
});

describe("PUT /api/admin/words", () => {
  it("새 단어는 보낸 상태와 상관없이 draft 로 201", async () => {
    const res = await putWord(sampleWord({ status: "active" }));
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ word: sampleWord({ status: "draft" }) });
    expect(await listWords("draft")).toEqual([sampleWord({ status: "draft" })]);
    expect(await listWords("active")).toEqual([]);
  });

  it("있던 단어는 내용만 바꾸고 상태는 그대로 200", async () => {
    await putWord(sampleWord());
    await setStatus(["gatsaeng"], "active");
    const res = await putWord(sampleWord({ meaning: "계획적으로 부지런하게 사는 삶", status: "retired" }));
    expect(res.status).toBe(200);
    expect(await listWords("all")).toEqual([sampleWord({ meaning: "계획적으로 부지런하게 사는 삶", status: "active" })]);
  });

  it("형식이 틀리면 400 BAD_REQUEST", async () => {
    const bodies = [
      { rawBody: "{ not json" },
      { rawBody: "[]" },
      { body: {} },
      { body: { word: "갓생" } },
      { body: { word: { ...sampleWord(), extra: 1 } } },
      { body: { word: sampleWord({ sources: ["http://dict.example/a", "https://news.example/b"] }) } },
    ];
    for (const b of bodies) {
      const res = await admin("/api/admin/words", { method: "PUT", ...b });
      expect(res.status, JSON.stringify(b)).toBe(400);
      expect(await res.json()).toEqual({ code: "BAD_REQUEST" });
    }
    expect(await listWords("all")).toEqual([]);
  });

  it("규칙에 걸리면 422 INVALID 와 problems", async () => {
    const res = await putWord(sampleWord({ examples: ["아무 말", "갓생 살기"], sources: ["https://dict.example/a", "https://dict.example/b"] }));
    expect(res.status).toBe(422);
    const body = await res.json<{ code: string; problems: { rule: string; message: string }[] }>();
    expect(body.code).toBe("INVALID");
    expect(body.problems.map((p) => p.rule).sort()).toEqual(["출처", "퀴즈"]);
    expect(await listWords("all")).toEqual([]);
  });

  it("같은 로케일에 같은 말(normKey)이 다른 아이디로 있으면 409 DUPLICATE 와 그 아이디", async () => {
    await putWord(sampleWord());
    await setStatus(["gatsaeng"], "retired");
    // 공백 · 전각은 normKey 가 지운다. 보이지 않는 글자는 형식 검사가 먼저 막는다.
    const dup = sampleWord({ id: "gat-2", word: " 갓 생" });
    const res = await putWord(dup);
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ code: "DUPLICATE", id: "gatsaeng" });
    expect((await listWords("all")).map((w) => w.id)).toEqual(["gatsaeng"]);
  });

  it("있던 단어를 다른 단어와 같은 말로 바꿔도 409", async () => {
    await putWord(sampleWord());
    await putWord(sampleWord({ id: "jmt", word: "존맛", examples: ["존맛 탱", "존맛 이다"] }));
    const res = await putWord(sampleWord({ id: "jmt" }));
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ code: "DUPLICATE", id: "gatsaeng" });
  });

  it("변형을 넣고 바꾸면 그대로 읽히고, 빼고 보내면 칸이 없어진다", async () => {
    expect((await putWord(sampleWord({ variants: ["갓생러"] }))).status).toBe(201);
    expect((await listWords("all"))[0].variants).toEqual(["갓생러"]);
    expect((await putWord(sampleWord({ variants: ["갓생러", "갓생하다"] }))).status).toBe(200);
    expect((await listWords("all"))[0].variants).toEqual(["갓생러", "갓생하다"]);
    expect((await putWord(sampleWord())).status).toBe(200);
    expect(await listWords("all")).toEqual([sampleWord({ status: "draft" })]);
  });

  it("변형이 다른 단어의 말이나 변형과 같으면 409 VARIANT_CONFLICT 와 그 아이디(퀴즈 정답이 둘이 된다)", async () => {
    await putWord(sampleWord({ variants: ["갓생러"] }));
    const jmt = (o: Partial<Word>) => sampleWord({ id: "jmt", word: "존맛", examples: ["존맛 탱", "존맛 이다"], ...o });
    for (const variants of [[" 갓 생"], ["갓생러"]]) {
      const res = await putWord(jmt({ variants }));
      expect(res.status, variants.join()).toBe(409);
      expect(await res.json()).toEqual({ code: "VARIANT_CONFLICT", id: "gatsaeng" });
    }
    expect((await listWords("all")).map((w) => w.id)).toEqual(["gatsaeng"]);
  });

  it("새 말이 다른 단어의 변형과 같아도 409 VARIANT_CONFLICT", async () => {
    await putWord(sampleWord({ variants: ["존맛"] }));
    const res = await putWord(sampleWord({ id: "jmt", word: "존맛", examples: ["존맛 탱", "존맛 이다"] }));
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ code: "VARIANT_CONFLICT", id: "gatsaeng" });
  });

  it("다른 로케일의 같은 변형은 충돌이 아니다", async () => {
    await putWord(sampleWord({ variants: ["갓생러"] }));
    expect((await putWord(sampleWord({ locale: "en-US", id: "jmt", word: "존맛", examples: ["존맛 탱", "존맛 이다"], variants: ["갓생러"] }))).status).toBe(201);
  });

  it("같은 단어를 같은 변형으로 다시 보내는 것은 충돌이 아니다", async () => {
    await putWord(sampleWord({ variants: ["갓생러"] }));
    expect((await putWord(sampleWord({ variants: ["갓생러"] }))).status).toBe(200);
  });

  it("다른 로케일의 같은 말은 중복이 아니다", async () => {
    await putWord(sampleWord());
    expect((await putWord(sampleWord({ locale: "en-US" }))).status).toBe(201);
  });

  it(`본문이 ${MAX_BODY_BYTES} 바이트를 넘으면 413`, async () => {
    const res = await admin("/api/admin/words", { method: "PUT", rawBody: JSON.stringify({ word: sampleWord(), pad: "x".repeat(MAX_BODY_BYTES) }) });
    expect(res.status).toBe(413);
    expect(await res.json()).toEqual({ code: "TOO_LARGE" });
  });
});

describe("GET /api/admin/words", () => {
  it("상태로 거르고 id 순으로 준다", async () => {
    await putWord(sampleWord({ id: "b-word", word: "비상", examples: ["비상 하나", "비상 둘"] }));
    await putWord(sampleWord({ id: "a-word", word: "에이스", examples: ["에이스 하나", "에이스 둘"] }));
    await putWord(sampleWord());
    await setStatus(["a-word"], "active");
    await setStatus(["b-word"], "retired");
    expect((await listWords("all")).map((w) => [w.id, w.status])).toEqual([["a-word", "active"], ["b-word", "retired"], ["gatsaeng", "draft"]]);
    expect((await listWords("draft")).map((w) => w.id)).toEqual(["gatsaeng"]);
    expect((await listWords("active")).map((w) => w.id)).toEqual(["a-word"]);
    expect((await listWords("retired")).map((w) => w.id)).toEqual(["b-word"]);
    expect(await listWords("all", "en-US")).toEqual([]);
  });

  it("로케일이나 상태가 없거나 틀리면 400", async () => {
    for (const q of ["", "?locale=ko-KR", "?status=all", "?locale=ko&status=all", "?locale=ko-KR&status=gone"]) {
      const res = await admin(`/api/admin/words${q}`);
      expect(res.status, q).toBe(400);
      expect(await res.json()).toEqual({ code: "BAD_REQUEST" });
    }
  });
});

describe("세 관리 길의 로케일 판정", () => {
  // 넣기(PUT)가 받는 로케일을 목록 · 상태 바꾸기가 막으면, 넣은 단어를 게시할 수 없다. 반대면 없는 로케일을 묻게 된다.
  it("넣기 · 목록 · 상태 바꾸기가 같은 로케일만 받는다", async () => {
    for (const locale of ["ko-KR", "en-US", "ko", "ko-kr", "KO-KR", "kor-KR", "ko_KR", "ko-KRX", "ko-KR\n", ""]) {
      await clearWords();
      const put = (await putWord(sampleWord({ locale }))).status;
      expect([201, 400], locale).toContain(put);
      const accepted = put === 201;
      const list = await admin(`/api/admin/words?locale=${encodeURIComponent(locale)}&status=all`);
      expect(list.status === 200, `목록 ${JSON.stringify(locale)}`).toBe(accepted);
      const status = await setStatus(["gatsaeng"], "active", locale);
      expect(status.status === 200, `상태 ${JSON.stringify(locale)}`).toBe(accepted);
      if (accepted) expect(await status.json()).toEqual({ changed: 1, missing: [] });
    }
  });
});

describe("POST /api/admin/words/status", () => {
  it("바뀐 수와 없는 아이디를 돌려준다(이미 그 상태인 것은 세지 않는다)", async () => {
    await putWord(sampleWord());
    await putWord(sampleWord({ id: "jmt", word: "존맛", examples: ["존맛 탱", "존맛 이다"] }));
    await setStatus(["jmt"], "active");
    const res = await setStatus(["gatsaeng", "jmt", "nope", "gatsaeng"], "active");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ changed: 1, missing: ["nope"] });
    expect((await listWords("active")).map((w) => w.id)).toEqual(["gatsaeng", "jmt"]);
  });

  it("다른 로케일의 아이디는 없는 것으로 본다", async () => {
    await putWord(sampleWord());
    expect(await (await setStatus(["gatsaeng"], "active", "en-US")).json()).toEqual({ changed: 0, missing: ["gatsaeng"] });
  });

  it("아이디는 1 ~ 200개", async () => {
    const ids = (n: number) => Array.from({ length: n }, (_, i) => `w${i}`);
    expect((await setStatus(ids(200), "active")).status).toBe(200);
    for (const n of [0, 201]) expect((await setStatus(ids(n), "active")).status, String(n)).toBe(400);
  });

  it("모양이 틀리면 400", async () => {
    const bodies: unknown[] = [
      { ids: ["gatsaeng"], status: "active" },
      { locale: "ko", ids: ["gatsaeng"], status: "active" },
      { locale: "ko-KR", ids: "gatsaeng", status: "active" },
      { locale: "ko-KR", ids: ["Gat Saeng"], status: "active" },
      { locale: "ko-KR", ids: [1], status: "active" },
      { locale: "ko-KR", ids: ["gatsaeng"], status: "gone" },
    ];
    for (const body of bodies) {
      const res = await admin("/api/admin/words/status", { method: "POST", body });
      expect(res.status, JSON.stringify(body)).toBe(400);
      expect(await res.json()).toEqual({ code: "BAD_REQUEST" });
    }
  });
});
