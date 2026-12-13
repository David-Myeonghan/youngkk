import { describe, expect, it } from "vitest";
import { sampleWord } from "../../registry/testkit";
import { AdminApiError, createAdminClient } from "./client";

const BASE = "https://yk.example";
const TOKEN = "s3cret-token";

type Sent = { url: string; method: string; headers: Headers; body: unknown };

/** 보낸 요청을 적어 두고 정해 둔 응답을 돌려주는 가짜 fetch. */
const fakeFetch = (respond: (sent: Sent) => Response) => {
  const sent: Sent[] = [];
  const fetch: typeof globalThis.fetch = async (input, init) => {
    const request = new Request(input, init);
    const text = await request.text();
    const one = { url: request.url, method: request.method, headers: request.headers, body: text === "" ? undefined : JSON.parse(text) };
    sent.push(one);
    return respond(one);
  };
  return { sent, fetch };
};

const client = (respond: (sent: Sent) => Response) => {
  const fake = fakeFetch(respond);
  return { ...fake, admin: createAdminClient({ base: BASE, token: TOKEN, fetch: fake.fetch }) };
};

/** 실패를 잡아 돌려준다. 던지지 않으면 시험이 떨어진다. */
const failure = async (run: () => Promise<unknown>): Promise<unknown> => {
  try {
    await run();
  } catch (error) {
    return error;
  }
  throw new Error("던지지 않았다");
};

describe("요청 모양", () => {
  it("list 는 GET /api/admin/words?locale&status 에 토큰을 달아 보내고 words 를 돌려준다", async () => {
    const { sent, admin } = client(() => Response.json({ words: [sampleWord({ status: "draft" })] }));
    expect(await admin.list("ko-KR", "draft")).toEqual([sampleWord({ status: "draft" })]);
    expect(sent).toHaveLength(1);
    expect(sent[0].method).toBe("GET");
    expect(sent[0].url).toBe(`${BASE}/api/admin/words?locale=ko-KR&status=draft`);
    expect(sent[0].headers.get("Authorization")).toBe(`Bearer ${TOKEN}`);
    expect(sent[0].body).toBeUndefined();
  });

  it("put 은 PUT /api/admin/words 에 { word } 를 JSON 으로 보낸다. 201 이면 새로 넣은 것이다", async () => {
    const word = sampleWord({ status: "draft" });
    const { sent, admin } = client(() => Response.json({ word }, { status: 201 }));
    expect(await admin.put(word)).toEqual({ created: true });
    expect(sent[0].method).toBe("PUT");
    expect(sent[0].url).toBe(`${BASE}/api/admin/words`);
    expect(sent[0].headers.get("Authorization")).toBe(`Bearer ${TOKEN}`);
    expect(sent[0].headers.get("Content-Type")).toBe("application/json");
    expect(sent[0].body).toEqual({ word });
  });

  it("put 이 200 이면 있던 단어의 내용만 바뀐 것이다", async () => {
    const { admin } = client(() => Response.json({ word: sampleWord() }));
    expect(await admin.put(sampleWord())).toEqual({ created: false });
  });

  it("setStatus 는 POST /api/admin/words/status 에 { locale, ids, status } 를 보내고 changed · missing 을 돌려준다", async () => {
    const { sent, admin } = client(() => Response.json({ changed: 1, missing: ["nope"] }));
    expect(await admin.setStatus("ko-KR", ["gatsaeng", "nope"], "active")).toEqual({ changed: 1, missing: ["nope"] });
    expect(sent[0].method).toBe("POST");
    expect(sent[0].url).toBe(`${BASE}/api/admin/words/status`);
    expect(sent[0].headers.get("Authorization")).toBe(`Bearer ${TOKEN}`);
    expect(sent[0].body).toEqual({ locale: "ko-KR", ids: ["gatsaeng", "nope"], status: "active" });
  });
});

describe("실패는 읽히는 오류가 된다", () => {
  it("401 은 상태와 code 를 담는다", async () => {
    const { admin } = client(() => Response.json({ code: "UNAUTHORIZED" }, { status: 401 }));
    const error = await failure(() => admin.list("ko-KR", "all"));
    expect(error).toBeInstanceOf(AdminApiError);
    expect(error).toMatchObject({ status: 401, code: "UNAUTHORIZED" });
    expect(String(error)).toContain("401");
    expect(String(error)).toContain("토큰");
  });

  it("409 는 이미 있는 단어의 아이디를 담는다", async () => {
    const { admin } = client(() => Response.json({ code: "DUPLICATE", id: "gatsaeng" }, { status: 409 }));
    const error = await failure(() => admin.put(sampleWord({ id: "gat-2" })));
    expect(error).toMatchObject({ status: 409, code: "DUPLICATE", duplicateOf: "gatsaeng" });
    expect(String(error)).toContain("gatsaeng");
  });

  it("409 VARIANT_CONFLICT 는 겹친 단어의 아이디를 글에 적는다", async () => {
    const { admin } = client(() => Response.json({ code: "VARIANT_CONFLICT", id: "gatsaeng" }, { status: 409 }));
    const error = await failure(() => admin.put(sampleWord({ id: "jmt" })));
    expect(error).toMatchObject({ status: 409, code: "VARIANT_CONFLICT", duplicateOf: undefined });
    expect(String(error)).toContain("변형이 다른 단어와 겹쳐요: gatsaeng");
  });

  it("422 는 규칙 문제 목록을 담는다", async () => {
    const problems = [{ rule: "출처", message: "서로 다른 사이트 2개 이상 필요" }, { rule: "퀴즈", message: "예문 1 에 「갓생」 없음" }];
    const { admin } = client(() => Response.json({ code: "INVALID", problems }, { status: 422 }));
    const error = await failure(() => admin.put(sampleWord()));
    expect(error).toMatchObject({ status: 422, code: "INVALID", problems });
    expect(String(error)).toContain("서로 다른 사이트 2개 이상 필요");
    expect(String(error)).toContain("예문 1 에 「갓생」 없음");
  });

  it("JSON 이 아닌 실패 응답도 상태는 담는다", async () => {
    const { admin } = client(() => new Response("<html>bad gateway</html>", { status: 502 }));
    const error = await failure(() => admin.setStatus("ko-KR", ["gatsaeng"], "retired"));
    expect(error).toMatchObject({ status: 502, code: undefined, problems: [] });
  });

  it("2xx 인데 모양이 다르면 받아들이지 않는다", async () => {
    const { admin } = client(() => Response.json({ items: [] }));
    await expect(admin.list("ko-KR", "all")).rejects.toThrow();
    for (const words of [[{}], [sampleWord(), { ...sampleWord(), id: 7 }], ["갓생"]]) {
      const broken = client(() => Response.json({ words }));
      await expect(broken.admin.list("ko-KR", "all"), JSON.stringify(words)).rejects.toThrow("응답 모양이 달라요");
    }
    const odd = client(() => Response.json({ word: sampleWord() }, { status: 202 }));
    await expect(odd.admin.put(sampleWord())).rejects.toThrow();
    const bad = client(() => Response.json({ changed: "1", missing: [] }));
    await expect(bad.admin.setStatus("ko-KR", ["gatsaeng"], "active")).rejects.toThrow();
  });

  it("연결이 안 되면 경로만 적고 서버 주소 · 토큰은 적지 않는다", async () => {
    const fetch: typeof globalThis.fetch = async () => {
      throw new TypeError("fetch failed", { cause: Object.assign(new Error(`connect ECONNREFUSED ${BASE}`), { code: "ECONNREFUSED" }) });
    };
    const error = await failure(() => createAdminClient({ base: BASE, token: TOKEN, fetch }).list("ko-KR", "all"));
    expect(String(error)).toContain("/api/admin/words");
    expect(String(error)).toContain("ECONNREFUSED");
    expect(String(error)).not.toContain(BASE);
    expect(String(error)).not.toContain(TOKEN);
  });

  it("오류 글에는 서버 주소 · 토큰이 들어가지 않는다", async () => {
    for (const status of [400, 401, 409, 413, 422, 500]) {
      const { admin } = client(() => Response.json({ code: "X" }, { status }));
      const error = await failure(() => admin.put(sampleWord()));
      expect(String(error), String(status)).not.toContain(BASE);
      expect(String(error), String(status)).not.toContain(TOKEN);
    }
  });
});
