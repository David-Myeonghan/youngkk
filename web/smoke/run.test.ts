import { execFile } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { adminChecks, checks } from "./checks";
import { FAKE_ADMIN_TOKEN, FAKE_STATS_TOKEN, createFakeSite, type FakeOverrides, type FakeSiteOptions } from "./fake-site";

const tsx = fileURLToPath(new URL("../../node_modules/.bin/tsx", import.meta.url));
const runScript = fileURLToPath(new URL("./run.ts", import.meta.url));
const servers: Server[] = [];

afterEach(() => {
  for (const server of servers.splice(0)) server.close();
});

/** 가짜 사이트를 127.0.0.1 의 빈 포트에 띄우고 그 주소를 준다. 받은 요청의 메서드를 methods 에 적는다. */
async function serve(overrides: FakeOverrides = {}, options: FakeSiteOptions = { noindex: false }, methods: string[] = []): Promise<string> {
  const site = createFakeSite(overrides, options);
  const server = createServer((req, res) => {
    methods.push(req.method ?? "GET");
    let body = "";
    req.setEncoding("utf8");
    req.on("data", (chunk: string) => (body += chunk));
    req.on("end", () => {
      const headers = new Headers();
      for (const [key, value] of Object.entries(req.headers)) if (typeof value === "string") headers.set(key, value);
      const out = site({ method: req.method ?? "GET", origin: `http://${req.headers.host}`, path: req.url ?? "/", headers, body });
      res.writeHead(out.status, out.headers);
      res.end(out.body ?? "");
    });
  });
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (address === null || typeof address === "string") throw new Error("포트를 얻지 못했어요");
  return `http://127.0.0.1:${address.port}`;
}

function run(args: string[]): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    execFile(tsx, [runScript, ...args], { encoding: "utf8" }, (error, stdout, stderr) => {
      resolve({ code: error === null ? 0 : typeof error.code === "number" ? error.code : -1, stdout, stderr });
    });
  });
}

function files(base: string, token?: string, admin?: string): { baseFile: string; tokenFile: string; adminFile: string } {
  const dir = mkdtempSync(join(tmpdir(), "smoke-run-"));
  const baseFile = join(dir, "base-url");
  const tokenFile = join(dir, "stats-token");
  const adminFile = join(dir, "admin-token");
  writeFileSync(baseFile, `${base}\n`);
  if (token !== undefined) writeFileSync(tokenFile, token);
  if (admin !== undefined) writeFileSync(adminFile, admin);
  return { baseFile, tokenFile, adminFile };
}

describe("smoke/run.ts", () => {
  it("전부 통과하면 줄마다 SMOKE ok 를 찍고 0 으로 끝난다. 주소는 어디에도 찍지 않는다", async () => {
    const base = await serve();
    const { baseFile, tokenFile } = files(base, FAKE_STATS_TOKEN);
    const out = await run(["--base-file", baseFile, "--stats-token-file", tokenFile]);
    expect(out.code).toBe(0);
    const lines = out.stdout.trimEnd().split("\n");
    expect(lines.slice(0, checks.length).every((line) => /^SMOKE ok [a-z-]+$/.test(line))).toBe(true);
    expect(lines).toHaveLength(checks.length + 1);
    expect(out.stdout + out.stderr).not.toContain(new URL(base).host);
    expect(out.stdout + out.stderr).not.toContain(FAKE_STATS_TOKEN);
  });

  it("하나라도 실패하면 SMOKE FAIL 줄(경로만)을 찍고 1 로 끝난다", async () => {
    const base = await serve({ "/api/health": () => ({ status: 503, body: "down" }) });
    const { baseFile } = files(base);
    const out = await run(["--base-file", baseFile]);
    expect(out.code).toBe(1);
    expect(out.stdout).toContain("SMOKE FAIL health GET /api/health: 상태 503 (기대 200)");
    expect(out.stdout).toContain("SMOKE ok home");
    expect(out.stdout + out.stderr).not.toContain(new URL(base).host);
  });

  it("토큰 파일을 줬는데 비어 있으면 통계 확인을 건너뛰지 않고 2 로 끝난다", async () => {
    const base = await serve();
    const { baseFile, tokenFile } = files(base, " \n");
    const out = await run(["--base-file", baseFile, "--stats-token-file", tokenFile]);
    expect(out.code).toBe(2);
    expect(out.stderr).toContain("--stats-token-file");
    expect(out.stdout).not.toContain("SMOKE");
  });

  it("관리 토큰 파일을 주면 관리 흐름까지 돌고 기록 줄(SMOKE info)을 찍는다. 토큰은 찍지 않는다", async () => {
    const base = await serve();
    const { baseFile, tokenFile, adminFile } = files(base, FAKE_STATS_TOKEN, FAKE_ADMIN_TOKEN);
    const out = await run(["--base-file", baseFile, "--stats-token-file", tokenFile, "--admin-token-file", adminFile]);
    expect(out.code).toBe(0);
    for (const check of adminChecks) expect(out.stdout).toContain(`SMOKE ok ${check.name}\n`);
    expect(out.stdout).toContain("SMOKE info words-visible-after 0s\n");
    expect(out.stdout).toContain("SMOKE info edge-cache MISS/HIT\n");
    expect(out.stdout).toContain(`SMOKE ${checks.length + adminChecks.length}/${checks.length + adminChecks.length} 통과`);
    expect(out.stdout + out.stderr).not.toContain(FAKE_ADMIN_TOKEN);
    expect(out.stdout + out.stderr).not.toContain(new URL(base).host);
  });

  it("관리 토큰 파일을 줬는데 비어 있으면 관리 흐름을 건너뛰지 않고 2 로 끝난다", async () => {
    const base = await serve();
    const { baseFile, adminFile } = files(base, undefined, "\n");
    const out = await run(["--base-file", baseFile, "--admin-token-file", adminFile]);
    expect(out.code).toBe(2);
    expect(out.stderr).toContain("--admin-token-file");
    expect(out.stdout).not.toContain("SMOKE");
  });

  it("--read-only 면 관리 토큰을 줘도 쓰는 확인을 건너뛰고, 서버는 GET · HEAD 만 받는다", async () => {
    const methods: string[] = [];
    const base = await serve({}, { noindex: false }, methods);
    const { baseFile, tokenFile, adminFile } = files(base, FAKE_STATS_TOKEN, FAKE_ADMIN_TOKEN);
    const out = await run(["--base-file", baseFile, "--stats-token-file", tokenFile, "--admin-token-file", adminFile, "--read-only"]);
    expect(out.code).toBe(0);
    const readOnly = checks.filter((c) => !c.writes);
    expect(out.stdout).toContain(`SMOKE ${readOnly.length}/${readOnly.length} 통과`);
    for (const check of [...checks, ...adminChecks].filter((c) => c.writes)) expect(out.stdout).not.toContain(`SMOKE ok ${check.name}\n`);
    expect(methods.length).toBeGreaterThan(0);
    expect(methods.filter((m) => m !== "GET" && m !== "HEAD")).toEqual([]);
  });

  it("--noindex 면 X-Robots-Tag 가 있어야 통과하고, 없으면 그 반대다", async () => {
    const staging = await serve({}, { noindex: true });
    const production = await serve();
    const onStaging = files(staging);
    const onProduction = files(production);
    expect((await run(["--base-file", onStaging.baseFile, "--noindex"])).code).toBe(0);
    expect((await run(["--base-file", onProduction.baseFile])).code).toBe(0);
    const missing = await run(["--base-file", onProduction.baseFile, "--noindex"]);
    expect(missing.code).toBe(1);
    expect(missing.stdout).toContain("SMOKE FAIL robots GET /: x-robots-tag null");
    const leaked = await run(["--base-file", onStaging.baseFile, "--read-only"]);
    expect(leaked.code).toBe(1);
    expect(leaked.stdout).toContain("SMOKE FAIL robots GET /: x-robots-tag");
  });

  it("주소 파일이 없으면 주소 없이 이유만 말하고 2 로 끝난다", async () => {
    const out = await run([]);
    expect(out.code).toBe(2);
    expect(out.stderr).toContain("--base-file");
  });
});
