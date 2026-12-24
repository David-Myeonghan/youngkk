import { env, exports } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import contract from "./flags.contract.json";
import { admin, BASE } from "../test/words-kit";
import { createHandler, routes } from "./index";
import type { AdminFlag, FlagLogEntry } from "./flags";

const ctx = { waitUntil() {}, passThroughOnException() {} } as unknown as ExecutionContext;
const publicFlags = () => exports.default.fetch(new Request(`${BASE}/api/flags`));
const put = (body: unknown, init: { auth?: string | null; origin?: string } = {}) =>
  admin("/api/admin/flags", { method: "PUT", body, ...init });
const adminList = async () => (await admin("/api/admin/flags")).json<{ flags: AdminFlag[]; log: FlagLogEntry[] }>();
const setState = async (state: string) => {
  const res = await put({ name: "funny-wrong", state, by: "admin" });
  expect(res.status).toBe(200);
  return (await res.json<{ flag: AdminFlag }>()).flag;
};

beforeEach(async () => {
  await env.DB.batch([env.DB.prepare("DELETE FROM flags"), env.DB.prepare("DELETE FROM flag_log")]);
});

describe("GET /api/flags", () => {
  it("줄이 없으면 모두 A(all_a)이고 60초 캐시를 허락한다", async () => {
    const res = await publicFlags();
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("public, max-age=60");
    expect(await res.json()).toEqual(contract.public.all_a);
  });

  it("세 상태가 계약 예시와 같은 모양으로 나간다", async () => {
    await setState("split");
    expect(await (await publicFlags()).json()).toEqual(contract.public.split);
    await setState("all_b");
    expect(await (await publicFlags()).json()).toEqual(contract.public.all_b);
    await setState("all_a");
    expect(await (await publicFlags()).json()).toEqual(contract.public.all_a);
  });
});

describe("PUT /api/admin/flags", () => {
  it("계약 예시 몸통으로 split 에 들어가면 실험 이름 funny-wrong-1", async () => {
    const res = await put(contract.put);
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    const { flag } = await res.json<{ flag: AdminFlag }>();
    expect(flag).toMatchObject(contract.adminFlag);
    expect(typeof flag.updatedAt).toBe("string");
  });

  it("split 에 다시 들어갈 때마다 실험 이름이 바뀐다(앞 숫자와 섞이지 않게)", async () => {
    expect((await setState("split")).experiment).toBe("funny-wrong-1");
    expect((await setState("all_a")).experiment).toBeNull();
    expect((await setState("split")).experiment).toBe("funny-wrong-2");
    expect((await setState("all_b")).experiment).toBeNull();
    expect((await setState("split")).experiment).toBe("funny-wrong-3");
  });

  it("같은 상태로 바꾸면 run 이 안 오르고 기록도 안 남는다", async () => {
    await setState("split");
    expect((await setState("split")).experiment).toBe("funny-wrong-1");
    await setState("all_a");
    await setState("all_a");
    const { log } = await adminList();
    expect(log.map((e) => [e.from, e.to])).toEqual([["split", "all_a"], ["all_a", "split"]]);
  });

  it("처음 상태(all_a)로 바꾸기는 기록 없이 200", async () => {
    expect((await setState("all_a")).state).toBe("all_a");
    expect((await adminList()).log).toEqual([]);
  });

  it("기록에 누가 · 무엇을 · 어느 실험으로 바꿨는지 새것부터 남는다", async () => {
    await put({ name: "funny-wrong", state: "split", by: "  david  " });
    await put({ name: "funny-wrong", state: "all_b", by: "bo" });
    const { log, flags } = await adminList();
    expect(log).toMatchObject([
      { name: "funny-wrong", from: "split", to: "all_b", experiment: null, by: "bo" },
      { name: "funny-wrong", from: "all_a", to: "split", experiment: "funny-wrong-1", by: "david" },
    ]);
    expect(flags).toMatchObject([
      { name: "funny-wrong", a: "on", b: "off", state: "all_b", run: 1, experiment: null },
      { name: "share-label", a: "share", b: "quiz", state: "all_a", run: 0, experiment: null },
      { name: "result-copy", a: "now", b: "new", state: "all_a", run: 0, experiment: null },
    ]);
  });

  it("읽은 뒤 다른 화면이 먼저 바꿨으면 덮어쓰지 않고 다시 읽는다", async () => {
    // 첫 읽기(all_a, run 0) 바로 뒤에 다른 관리 화면이 split · run 5 로 바꾼 것처럼 끼워 넣는다.
    let fired = false;
    const racing = new Proxy(env.DB, {
      get(target, key) {
        if (key === "prepare") {
          return (sql: string) => {
            const statement = target.prepare(sql);
            if (!sql.startsWith("SELECT name, state, run") || fired) return statement;
            return {
              all: async () => {
                const result = await statement.all();
                fired = true;
                await target.prepare("INSERT INTO flags (name, state, run, updated_at) VALUES ('funny-wrong', 'split', 5, 'x')").run();
                return result;
              },
            };
          };
        }
        const value: unknown = Reflect.get(target, key);
        return typeof value === "function" ? (value as (...args: unknown[]) => unknown).bind(target) : value;
      },
    });
    const res = await createHandler(routes).fetch(
      new Request(`${BASE}/api/admin/flags`, { method: "PUT", headers: { Authorization: `Bearer ${env.ADMIN_TOKEN}` }, body: JSON.stringify(contract.put) }),
      { ...env, DB: racing } as unknown as Env,
      ctx,
    );
    expect(fired).toBe(true);
    expect((await res.json<{ flag: AdminFlag }>()).flag.experiment).toBe("funny-wrong-5");
    expect(await (await publicFlags()).json()).toEqual({
      version: 1,
      flags: { "funny-wrong": { state: "split", experiment: "funny-wrong-5" }, "share-label": { state: "all_a" }, "result-copy": { state: "all_a" } },
    });
    expect((await adminList()).log).toEqual([]);
  });

  it("바꾼 사람 이름은 단어 칸과 같은 판정 — 이모지 이음 글자(ZWJ)는 받는다", async () => {
    const res = await put({ name: "funny-wrong", state: "all_b", by: "👩‍💻" });
    expect(res.status).toBe(200);
    expect((await adminList()).log[0]?.by).toBe("👩‍💻");
  });

  it("읽을 때마다 다른 화면이 먼저 바꾸면 세 번 뒤 409 CONFLICT 이고 이 요청의 기록은 없다", async () => {
    await env.DB.prepare("INSERT INTO flags (name, state, run, updated_at) VALUES ('funny-wrong', 'all_b', 0, 'x')").run();
    let reads = 0;
    const racing = new Proxy(env.DB, {
      get(target, key) {
        if (key === "prepare") {
          return (sql: string) => {
            const statement = target.prepare(sql);
            if (!sql.startsWith("SELECT name, state, run")) return statement;
            return {
              all: async () => {
                const result = await statement.all();
                reads += 1;
                await target.prepare("UPDATE flags SET run = run + 1 WHERE name = 'funny-wrong'").run();
                return result;
              },
            };
          };
        }
        const value: unknown = Reflect.get(target, key);
        return typeof value === "function" ? (value as (...args: unknown[]) => unknown).bind(target) : value;
      },
    });
    const res = await createHandler(routes).fetch(
      new Request(`${BASE}/api/admin/flags`, { method: "PUT", headers: { Authorization: `Bearer ${env.ADMIN_TOKEN}` }, body: JSON.stringify(contract.put) }),
      { ...env, DB: racing } as unknown as Env,
      ctx,
    );
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ code: "CONFLICT" });
    expect(reads).toBe(3);
    expect((await adminList()).log).toEqual([]);
  });

  it("모양이 틀리면 400, 모르는 flag 는 404, 아무것도 안 바뀐다", async () => {
    const bad = [
      { name: "funny-wrong", state: "half", by: "a" },
      { name: "funny-wrong", state: "split" },
      { name: "funny-wrong", state: "split", by: "" },
      { name: "funny-wrong", state: "split", by: "   " },
      { name: "funny-wrong", state: "split", by: "x".repeat(101) },
      { name: "funny-wrong", state: "split", by: "a\nb" },
      { name: "funny-wrong", state: "split", by: "a\u202eb" },
      { name: "funny-wrong", state: "split", by: "a\u0085b" },
      { name: "funny-wrong", state: "split", by: "\u200b" },
      { name: 3, state: "split", by: "a" },
      { state: "split", by: "a" },
    ];
    for (const body of bad) expect((await put(body)).status, JSON.stringify(body)).toBe(400);
    const unknown = await put({ name: "nope", state: "split", by: "a" });
    expect(unknown.status).toBe(404);
    expect(await unknown.json()).toEqual({ code: "UNKNOWN_FLAG" });
    expect((await admin("/api/admin/flags", { method: "PUT", rawBody: "[1]" })).status).toBe(400);
    expect(await (await publicFlags()).json()).toEqual(contract.public.all_a);
  });

  it("토큰이 없거나 틀리면 401, 다른 출처의 PUT 은 403", async () => {
    for (const auth of [null, "Bearer wrong", `Bearer ${env.STATS_TOKEN}`]) {
      expect((await put(contract.put, { auth })).status).toBe(401);
      expect((await admin("/api/admin/flags", { auth })).status).toBe(401);
    }
    expect((await put(contract.put, { origin: "https://evil.example" })).status).toBe(403);
    expect(await (await publicFlags()).json()).toEqual(contract.public.all_a);
  });

  it("공개 GET 에는 PUT 이 없다(405)", async () => {
    const res = await exports.default.fetch(new Request(`${BASE}/api/flags`, { method: "PUT", body: "{}" }));
    expect(res.status).toBe(405);
  });
});
