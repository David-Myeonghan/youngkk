import { spawnSync, execFileSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const script = resolve(import.meta.dirname, "../scripts/ci/wrangler-quiet.sh");
const filter = (code: number, input: string): string =>
  execFileSync("bash", [script, "--yk-filter", String(code)], { input, encoding: "utf8" });
const ansi = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, "g");
const lines = (...rows: string[]): string => rows.join("\n") + "\n";

const fixture = [
  "⛅️ wrangler 4.0.0",
  "Total Upload: 12.3 KiB / gzip: 4.1 KiB",
  "Deployed yeongkk triggers",
  "  https://yeongkk.someone.workers.dev",
  '"database_id": "11111111-2222-3333-4444-555555555555"',
  "owner contact: someone@example.com",
  "✘ [ERROR] A request to the Cloudflare API failed. Authentication error [code: 10000]",
  "",
  "Getting User settings...",
  "👋 You are logged in with an API Token.",
  "┌──────────────────────┬──────────────────────────────────┐",
  "│ Account Name         │ Account ID                       │",
  "├──────────────────────┼──────────────────────────────────┤",
  "│ someone@example.com's Account │ abcdef                 │",
  "└──────────────────────┴──────────────────────────────────┘",
  "🔓 Token Permissions:",
  "Scope (Access)",
  "- workers (write)",
  "🪵  Logs were written to /tmp/wrangler.log",
  "",
].join("\n");

describe("wrangler-quiet 걸러내기", () => {
  it("성공(0): 이메일 · 하위 도메인 · whoami 구역을 가리고 database_id 는 남긴다", () => {
    const out = filter(0, fixture);
    expect(out).not.toContain("someone@example.com");
    expect(out).not.toContain("someone.workers.dev");
    expect(out).toContain("[가림]");
    expect(out).toContain("https://yeongkk.[가림].workers.dev");
    expect(out).toContain('"database_id": "11111111-2222-3333-4444-555555555555"');
    expect(out).not.toContain("Account Name");
    expect(out).not.toContain("Getting User settings");
    expect(out.trimEnd().split("\n").at(-1)).toContain("가렸습니다");
  });

  it("실패(1): 계정 표 · whoami 구역을 지우고 오류 줄과 안내를 남긴다", () => {
    const out = filter(1, fixture);
    expect(out).not.toContain("@");
    expect(out).toContain("[code: 10000]");
    expect(out).toContain("https://yeongkk.[가림].workers.dev");
    expect(out).not.toContain("someone.workers.dev");
    expect(out).toContain("database_id");
    expect(out).toContain("Logs were written");
    for (const gone of ["Account Name", "│", "┌", "├", "└", "Getting User settings", "You are logged in", "Token Permissions", "workers (write)"]) {
      expect(out).not.toContain(gone);
    }
    expect(out.trimEnd().split("\n").at(-1)).toContain("npx wrangler whoami");
  });

  describe("표 줄 규칙 (구역 밖)", () => {
    it("줄 맨 앞이 표 문자인 줄만 지운다 (│ ┌ ├ └ |)", () => {
      const out = filter(
        1,
        lines(
          "build start",
          "│ SECRET_BAR │ Account ID │",
          "┌ SECRET_TOP ┐",
          "├ SECRET_MID ┤",
          "└ SECRET_BOTTOM ┘",
          "| SECRET_PIPE | Account ID |",
          "   │ SECRET_INDENT │",
          "build end",
        ),
      );
      expect(out).not.toContain("SECRET_");
      expect(out).toContain("build start");
      expect(out).toContain("build end");
    });

    it("색 코드가 앞에 붙은 표 줄도 지운다", () => {
      const out = filter(1, lines("build start", "\u001b[90m│ SECRET_COLOR │\u001b[0m", "\u001b[2m\u001b[90m├ SECRET_COLOR2 ┤", "build end"));
      expect(out).not.toContain("SECRET_");
      expect(out).toContain("build end");
    });

    it("줄 중간의 │ · || 는 표 줄이 아니라서 남긴다 (esbuild 소스 발췌, SQL)", () => {
      const out = filter(
        1,
        lines(
          '✘ [ERROR] Could not resolve "./askk"',
          "    src/index.ts:1:21:",
          '      1 │ import { postAsk } from "./askk";',
          "        ╵                      ~~~~~~~~",
          "SELECT a || b FROM t",
        ),
      );
      expect(out).toContain('1 │ import { postAsk } from "./askk";');
      expect(out).toContain("SELECT a || b FROM t");
      expect(out).toContain("src/index.ts:1:21:");
    });

    it("Getting User settings 줄 없이 나온 표 머리줄 · 데이터 줄도 계정 이름이 나가지 않는다", () => {
      const out = filter(
        1,
        lines("build start", "│ Account Name │ Account ID │", "│ my-secret-team's Account │ abcdef │", "build end"),
      );
      expect(out).not.toContain("my-secret-team");
      expect(out).not.toContain("Account Name");
      expect(out).toContain("build end");
    });
  });

  describe("구역 시작", () => {
    it.each([
      ["Getting User settings", "Getting User settings..."],
      ["You are logged in", "👋 You are logged in with an API Token."],
      ["색 코드가 낀 Getting User settings", "\u001b[1mGetting User settings\u001b[0m..."],
    ])("%s 부터 끝 표시까지 지운다", (_name, start) => {
      const out = filter(1, lines("before", start, "SECRET_NAME line", "SECRET_SCOPE line", "🪵  Logs were written to x", "after"));
      expect(out).not.toContain("SECRET_");
      expect(out).toContain("before");
      expect(out).toContain("Logs were written");
      expect(out).toContain("after");
    });
  });

  describe("구역 끝", () => {
    it.each([
      ["🪵 로그 줄", "🪵  Logs were written to /tmp/x.log"],
      ["✘ 줄", "✘ failure without tag"],
      ["들여쓴 ✘ 줄", "  ✘ failure without tag"],
      ["▲ 줄", "▲ caution without tag"],
      ["줄 맨 앞 [ERROR]", "[ERROR] bare error"],
      ["줄 맨 앞 [WARNING]", "[WARNING] bare warning"],
      ["✘ [ERROR] 줄", "✘ [ERROR] A request to the Cloudflare API failed"],
      ["색 코드가 낀 ✘ [ERROR] 줄", "\u001b[31m✘ \u001b[41;31m[\u001b[41;97mERROR\u001b[41;31m]\u001b[0m A request failed"],
      ["▲ [WARNING] 줄", "▲ [WARNING] something odd"],
    ])("%s 에서 구역이 닫히고 그 줄과 뒤 줄이 나온다", (_name, end) => {
      const out = filter(
        1,
        lines("Getting User settings...", "👋 You are logged in with an API Token.", "SECRET_NAME line", end, "TAIL_LINE one", "TAIL_LINE two"),
      );
      expect(out).not.toContain("SECRET_");
      expect(out).not.toContain("Getting User settings");
      expect(out.replace(ansi, "")).toContain(end.replace(ansi, "").trim());
      expect(out).toContain("TAIL_LINE one");
      expect(out).toContain("TAIL_LINE two");
    });

    it("whoami 블록 바로 뒤에 ✘ [ERROR] 가 오고 🪵 가 없어도 오류와 그 뒤가 나오고 계정 이름은 안 나온다", () => {
      const out = filter(
        1,
        lines(
          "Getting User settings...",
          "👋 You are logged in with an API Token.",
          "┌─────┬─────┐",
          "│ Account Name │ Account ID │",
          "│ my-secret-team's Account │ abcdef │",
          "└─────┴─────┘",
          "✘ [ERROR] Authentication error [code: 10000]",
          "  If you think this is a bug, report it.",
        ),
      );
      expect(out).not.toContain("my-secret-team");
      expect(out).toContain("[code: 10000]");
      expect(out).toContain("If you think this is a bug");
    });
  });

  describe("workers.dev 하위 도메인 가림", () => {
    it.each([0, 1])("종료 코드 %i: 워커 이름과 꼬리는 남기고 하위 도메인만 가린다", (code) => {
      const out = filter(code, lines("  https://yeongkk.some-name.workers.dev", "some-name.workers.dev"));
      expect(out).toContain("https://yeongkk.[가림].workers.dev\n");
      expect(out).toContain("\n[가림].workers.dev\n");
      expect(out).not.toContain("some-name");
    });

    it("경로가 붙은 주소도 가리고 경로는 남긴다", () => {
      const out = filter(0, lines("see https://yeongkk.some-name.workers.dev/api/health?x=1 now"));
      expect(out).toContain("see https://yeongkk.[가림].workers.dev/api/health?x=1 now");
      expect(out).not.toContain("some-name");
    });

    it("한 줄에 여러 개여도 모두 가린다", () => {
      const out = filter(0, lines("a.one-name.workers.dev and https://b.two-name.workers.dev, three-name.workers.dev"));
      expect(out).toContain("a.[가림].workers.dev and https://b.[가림].workers.dev, [가림].workers.dev");
      expect(out).not.toMatch(/one-name|two-name|three-name/);
    });

    it("색 코드 안의 주소도 가리고 색 코드는 그대로 둔다", () => {
      const out = filter(0, lines("\u001b[36mhttps://yeongkk.some-name.workers.dev\u001b[0m", "\u001b[1msome-name.workers.dev\u001b[0m"));
      expect(out).toContain("\u001b[36mhttps://yeongkk.[가림].workers.dev\u001b[0m");
      expect(out).toContain("\u001b[1m[가림].workers.dev\u001b[0m");
      expect(out).not.toContain("some-name");
    });

    it("대문자가 섞여도 가리고 꼬리 글자는 쓴 그대로 둔다", () => {
      const out = filter(0, lines("https://Yeongkk.Some-Name.Workers.DEV/x", "SOME-NAME.WORKERS.DEV"));
      expect(out).toContain("https://Yeongkk.[가림].Workers.DEV/x");
      expect(out).toContain("[가림].WORKERS.DEV");
      expect(out.toLowerCase()).not.toContain("some-name");
    });

    it("workers.dev 가 없는 줄은 그대로 둔다", () => {
      const row = "Deployed yeongkk triggers https://mwonmal.mydav.dev/privacy/ (workers dev, workers.example.com)";
      expect(filter(0, lines(row))).toBe(lines(row));
    });
  });

  describe("성공(0)에서의 whoami 구역", () => {
    const whoami = [
      "Getting User settings...",
      "👋 You are logged in with an Account API Token, associated with the account my-secret-team.",
      "ℹ️  The API Token is read from the CLOUDFLARE_API_TOKEN environment variable.",
      "┌──────────────┬────────────┐",
      "│ Account Name │ Account ID │",
      "│ my-secret-team │ abcdef │",
      "└──────────────┴────────────┘",
      "🔓 To see token permissions visit https://dash.cloudflare.com/abcdef/api-tokens",
    ];

    it("구역을 지우고, 지웠다는 안내를 끝에 한 줄 붙인다", () => {
      const out = filter(0, lines("before", ...whoami, "after"));
      expect(out).not.toMatch(/my-secret-team|Account Name|Getting User settings|You are logged in|api-tokens/);
      expect(out).toContain("before");
      expect(out.trimEnd().split("\n").at(-1)).toContain("npx wrangler whoami");
    });

    it("구역이 없으면 안내 줄도 붙이지 않는다", () => {
      expect(filter(0, lines("Deployed yeongkk triggers", "Current Version ID: 1"))).toBe(lines("Deployed yeongkk triggers", "Current Version ID: 1"));
    });

    it("끝 표시가 없는 구역이 바로 뒤의 database_id · 배포 줄을 삼키지 않는다", () => {
      const out = filter(
        0,
        lines(...whoami, "{", '  "d1_databases": [', "    {", '      "binding": "DB",', '      "database_id": "11111111-2222-3333-4444-555555555555"', "    }", "  ]", "}"),
      );
      expect(out).not.toContain("my-secret-team");
      expect(out).toContain('"database_id": "11111111-2222-3333-4444-555555555555"');
      expect(out).toContain('"binding": "DB"');
      const out2 = filter(0, lines(...whoami, "Total Upload: 1 KiB", "Deployed yeongkk triggers", "  https://mwonmal.mydav.dev"));
      expect(out2).toContain("Total Upload: 1 KiB");
      expect(out2).toContain("https://mwonmal.mydav.dev");
    });

    it.each([
      ["{ 줄", "{"],
      ["} 줄", "}"],
      ["[ 줄", "["],
      ["] 줄", "]"],
      ['" 로 시작하는 줄', '"database_id": "11111111-2222-3333-4444-555555555555"'],
      ["들여쓴 \" 줄", '      "binding": "DB",'],
      ["✅ 줄", "✅ Successfully created DB 'yeongkk' in region APAC"],
      ["🌀 줄", "🌀 Executing on remote database yeongkk"],
      ["Total Upload 줄", "Total Upload: 1 KiB / gzip: 1 KiB"],
      ["Uploaded 줄", "Uploaded yeongkk (1.00 sec)"],
      ["Deployed 줄", "Deployed yeongkk triggers (0.50 sec)"],
      ["Current Version ID 줄", "Current Version ID: 00000000-0000-0000-0000-000000000001"],
      ["Published 줄", "Published yeongkk (0.50 sec)"],
    ])("성공이면 %s 에서 구역을 닫고 그 줄부터 남긴다 (뜻: 이 표시를 빼면 잡힘)", (_name, row) => {
      const out = filter(0, lines(...whoami, row, "TAIL"));
      expect(out).not.toContain("my-secret-team");
      expect(out).toContain(row);
      expect(out).toContain("TAIL");
    });

    it("실패(1)에서는 결과 줄이 구역을 닫지 않는다 (뜻: 성공 전용 조건을 빼면 잡힘)", () => {
      const out = filter(1, lines(...whoami, "Deployed yeongkk triggers", "SECRET after deployed", "🪵  Logs were written to x", "after"));
      expect(out).not.toContain("SECRET after deployed");
      expect(out).not.toContain("Deployed yeongkk triggers");
      expect(out).toContain("after");
    });

    it("구역 밖의 표 줄은 성공이면 남긴다 (d1 migrations 표)", () => {
      const migrations = [
        "Migrations to be applied:",
        "┌─────────────────┬────────┐",
        "│ name            │ status │",
        "├─────────────────┼────────┤",
        "│ 0001_init.sql   │ ✅     │",
        "└─────────────────┴────────┘",
        "| 0002_x.sql | ok |",
      ];
      const out = filter(0, lines(...migrations));
      expect(out).toBe(lines(...migrations));
    });

    it("d1 create 의 database_id 조각은 그대로 나온다", () => {
      const snippet = [
        "✅ Successfully created DB 'yeongkk' in region WEUR",
        "Created your new D1 database.",
        "",
        "{",
        '  "d1_databases": [',
        "    {",
        '      "binding": "DB",',
        '      "database_name": "yeongkk",',
        '      "database_id": "11111111-2222-3333-4444-555555555555"',
        "    }",
        "  ]",
        "}",
      ];
      expect(filter(0, lines(...snippet))).toBe(lines(...snippet));
    });
  });

  describe("래퍼 (가짜 npm)", () => {
    it("인자 · 종료 코드를 그대로 전달하고, 출력은 걸러서 내고, 임시 파일을 남기지 않는다", () => {
      const root = mkdtempSync(join(tmpdir(), "yk-quiet-"));
      const bin = join(root, "bin");
      const tmp = join(root, "tmp");
      mkdirSync(bin);
      mkdirSync(tmp);
      writeFileSync(join(bin, "npm"), '#!/bin/sh\necho "ARGS:$*"\necho "owner: someone@example.com"\nexit 7\n');
      chmodSync(join(bin, "npm"), 0o755);
      const run = spawnSync("bash", [script, "d1", "execute", "yeongkk", "--local"], {
        encoding: "utf8",
        env: { ...process.env, PATH: `${bin}:${process.env.PATH ?? ""}`, TMPDIR: tmp },
      });
      expect(run.status).toBe(7);
      expect(run.stdout).toContain("ARGS:exec --no -- wrangler d1 execute yeongkk --local");
      expect(run.stdout).not.toContain("someone@example.com");
      expect(run.stdout).toContain("[가림]");
      expect(run.stdout).toContain("npx wrangler whoami");
      expect(readdirSync(tmp)).toEqual([]);
    });

    it("성공(0)이면 종료 코드 0, 안내 줄 없음", () => {
      const root = mkdtempSync(join(tmpdir(), "yk-quiet-"));
      writeFileSync(join(root, "npm"), '#!/bin/sh\necho "ok $*"\n');
      chmodSync(join(root, "npm"), 0o755);
      const run = spawnSync("bash", [script, "deploy"], { encoding: "utf8", env: { ...process.env, PATH: `${root}:${process.env.PATH ?? ""}` } });
      expect(run.status).toBe(0);
      expect(run.stdout).toContain("ok exec --no -- wrangler deploy");
      expect(run.stdout).not.toContain("가렸습니다");
    });
  });
});
