import { execFile } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { NOINDEX_ROBOTS_TAG } from "../server/noindex";
import { withNoindexRule } from "./noindex-assets";

const EXISTING = "/_next/static/*\n  Cache-Control: public, max-age=31536000, immutable\n";

describe("withNoindexRule", () => {
  it("있던 규칙은 그대로 두고, 모든 경로(/*)에 Worker 와 같은 X-Robots-Tag 를 다는 규칙을 덧붙인다", () => {
    expect(withNoindexRule(EXISTING)).toBe(`${EXISTING}\n/*\n  X-Robots-Tag: ${NOINDEX_ROBOTS_TAG}\n`);
  });

  it("끝 줄바꿈이 없거나 빈 파일이어도 규칙이 앞 줄에 붙지 않는다", () => {
    expect(withNoindexRule(EXISTING.trimEnd())).toBe(withNoindexRule(EXISTING));
    expect(withNoindexRule("")).toBe(`\n/*\n  X-Robots-Tag: ${NOINDEX_ROBOTS_TAG}\n`);
  });

  it("이미 X-Robots-Tag 가 있으면 두 번 더하지 않고 던진다(한 빌드에 두 번 부르면 단계 순서가 틀린 것이다)", () => {
    expect(() => withNoindexRule(withNoindexRule(EXISTING))).toThrow("X-Robots-Tag");
  });
});

describe("smoke/noindex-assets.ts", () => {
  const tsx = fileURLToPath(new URL("../../node_modules/.bin/tsx", import.meta.url));
  const script = fileURLToPath(new URL("./noindex-assets.ts", import.meta.url));
  const run = (args: string[]) =>
    new Promise<number>((resolve) => execFile(tsx, [script, ...args], (error) => resolve(error === null ? 0 : typeof error.code === "number" ? error.code : -1)));

  it("준 파일을 그 자리에서 고치고 0 으로 끝난다", async () => {
    const file = join(mkdtempSync(join(tmpdir(), "noindex-assets-")), "_headers");
    writeFileSync(file, EXISTING);
    expect(await run([file])).toBe(0);
    expect(readFileSync(file, "utf8")).toBe(withNoindexRule(EXISTING));
  });

  it("파일이 없으면 새로 만들지 않고 실패한다(빌드가 _headers 를 옮기지 않은 것이다)", async () => {
    const missing = join(mkdtempSync(join(tmpdir(), "noindex-assets-")), "_headers");
    expect(await run([missing])).not.toBe(0);
    expect(() => readFileSync(missing)).toThrow();
  });
});
