import { execFile } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { createServer, type IncomingMessage, type Server } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const script = resolve(import.meta.dirname, "../scripts/ci/wait-until.sh");
const servers: Server[] = [];

afterEach(() => {
  for (const server of servers.splice(0)) server.close();
});

/** 요청을 차례로 받아 respond 가 정한 상태 · 본문으로 답하는 서버. 받은 요청을 seen 에 적는다. */
async function serve(respond: (n: number, req: IncomingMessage) => { status: number; body?: string }): Promise<{ url: string; seen: IncomingMessage[] }> {
  const seen: IncomingMessage[] = [];
  const server = createServer((req, res) => {
    seen.push(req);
    const out = respond(seen.length, req);
    res.writeHead(out.status);
    res.end(out.body ?? "");
  });
  servers.push(server);
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const address = server.address();
  if (address === null || typeof address === "string") throw new Error("포트를 얻지 못했어요");
  return { url: `http://127.0.0.1:${address.port}/x`, seen };
}

function run(args: string[]): Promise<{ code: number; out: string }> {
  return new Promise((done) => {
    execFile("bash", [script, ...args], { encoding: "utf8" }, (error, stdout, stderr) => {
      done({ code: error === null ? 0 : typeof error.code === "number" ? error.code : -1, out: stdout + stderr });
    });
  });
}

describe("scripts/ci/wait-until.sh", () => {
  it("200 이 올 때까지 다시 묻고, 오면 걸린 시간과 몇 번째인지 찍고 0", async () => {
    const site = await serve((n) => ({ status: n < 2 ? 503 : 200 }));
    const out = await run(["20", site.url]);
    expect(out.code).toBe(0);
    expect(out.out).toMatch(/됨: \d+초 \(2 번째\)/);
  });

  it("--body-contains 면 200 이어도 본문에 그 글자가 나올 때까지 기다린다(옛 판이 200 을 주는 동안)", async () => {
    const site = await serve((n) => ({ status: 200, body: n < 2 ? '"b":"old-build"' : '"b":"new-build"' }));
    const out = await run(["20", site.url, "--body-contains", "new-build"]);
    expect(out.code).toBe(0);
    expect(site.seen).toHaveLength(2);
  });

  it("--header-file 의 머리말을 보낸다(토큰을 명령줄에 두지 않는다)", async () => {
    const dir = mkdtempSync(join(tmpdir(), "wait-until-"));
    const header = join(dir, "h");
    writeFileSync(header, "Authorization: Bearer t0k\n");
    const site = await serve((_, req) => ({ status: req.headers.authorization === "Bearer t0k" ? 200 : 401 }));
    expect((await run(["20", site.url, "--header-file", header])).code).toBe(0);
  });

  it("한도 안에 안 되면 마지막 상태와 시도 수를 찍고 1. 한도를 넘겨 기다리지 않는다", async () => {
    const site = await serve(() => ({ status: 200, body: "old" }));
    const started = Date.now();
    const out = await run(["3", site.url, "--body-contains", "new"]);
    expect(out.code).toBe(1);
    expect(out.out).toContain("3초 안에 되지 않았습니다");
    expect(out.out).toContain("200 이지만 본문에 찾는 글자가 없음");
    // 한도(3초)를 넘겨 쉬지 않는다. 남은 시간이 쉬는 시간(2초)보다 짧으면 쉬지 않고 끝낸다. 0.5초는 bash · curl 을 띄우는 몫이다.
    expect(Date.now() - started).toBeLessThan(3_500);
  }, 10_000);

  it("인자가 틀리면 2", async () => {
    for (const args of [[], ["x", "http://127.0.0.1:9/"], ["5"], ["5", "http://127.0.0.1:9/", "--nope", "1"]]) expect((await run(args)).code).toBe(2);
  });
});
