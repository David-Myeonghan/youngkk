import { execFile } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { baseUrlOf, readBaseUrl } from "./base-url";

const tsx = fileURLToPath(new URL("../../node_modules/.bin/tsx", import.meta.url));
const script = fileURLToPath(new URL("./base-url.ts", import.meta.url));

function run(args: string[]): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    execFile(tsx, [script, ...args], { encoding: "utf8" }, (error, stdout, stderr) => {
      resolve({ code: error === null ? 0 : typeof error.code === "number" ? error.code : -1, stdout, stderr });
    });
  });
}

/** 시험용 wrangler 설정 파일. 맨 위(실서버)와 env.staging 의 routes 를 따로 준다. */
function config(top: unknown[], staging: unknown[]): string {
  const dir = mkdtempSync(join(tmpdir(), "base-url-"));
  const file = join(dir, "wrangler.jsonc");
  writeFileSync(file, JSON.stringify({ name: "w", main: "x.ts", compatibility_date: "2026-11-22", routes: top, env: { staging: { routes: staging } } }));
  return file;
}

describe("baseUrlOf", () => {
  it("커스텀 도메인 하나의 https 주소. 다른 모양의 route 와 custom_domain: false 는 세지 않는다", () => {
    expect(
      baseUrlOf(
        ["old.example.com/*", { pattern: "zone.example.com/*", zone_name: "example.com" }, { pattern: "x.example.com", custom_domain: false }, { pattern: "a.example.com", custom_domain: true }],
        "staging",
      ),
    ).toBe("https://a.example.com");
  });

  it("커스텀 도메인이 없으면 환경 이름과 개수를 말하며 던진다", () => {
    expect(() => baseUrlOf(undefined, "production")).toThrow("production 에 커스텀 도메인(routes 의 custom_domain: true)이 0개");
    expect(() => baseUrlOf(["a.example.com/*"], "staging")).toThrow("staging 에 커스텀 도메인(routes 의 custom_domain: true)이 0개");
  });

  it("둘 이상이면 어느 쪽을 볼지 정할 수 없어 던진다", () => {
    expect(() =>
      baseUrlOf([{ pattern: "a.example.com", custom_domain: true }, { pattern: "b.example.com", custom_domain: true }], "staging"),
    ).toThrow("2개");
  });
});

describe("readBaseUrl", () => {
  it("실서버는 맨 위 설정, staging 은 env.staging 의 도메인을 읽는다(환경으로 이어지지 않는다)", () => {
    const file = config([{ pattern: "top.example.com", custom_domain: true }], [{ pattern: "stage.example.com", custom_domain: true }]);
    expect(readBaseUrl("production", file)).toBe("https://top.example.com");
    expect(readBaseUrl("staging", file)).toBe("https://stage.example.com");
  });

  it("staging 에 도메인이 없으면 맨 위 것을 쓰지 않고 던진다", () => {
    const file = config([{ pattern: "top.example.com", custom_domain: true }], []);
    expect(() => readBaseUrl("staging", file)).toThrow("staging 에 커스텀 도메인");
  });

  it("저장소의 설정: 두 환경이 서로 다른 mydav.dev 하위 도메인이다", () => {
    expect(readBaseUrl("production")).toBe("https://mwonmal.mydav.dev");
    expect(readBaseUrl("staging")).toBe("https://mwonmal-staging.mydav.dev");
  });
});

describe("smoke/base-url.ts", () => {
  it("staging 주소 한 줄만 표준출력에 찍고 0 으로 끝난다(워크플로가 그대로 주소 파일로 받는다)", async () => {
    const out = await run(["staging"]);
    expect(out.code).toBe(0);
    expect(out.stdout).toBe(`${readBaseUrl("staging")}\n`);
  });

  it("환경 이름이 없거나 모르는 것이면 2 로 끝난다", async () => {
    for (const args of [[], ["prod"], ["staging", "production"]]) {
      const out = await run(args);
      expect(out.code).toBe(2);
      expect(out.stdout).toBe("");
      expect(out.stderr).toContain("production | staging");
    }
  });
});
