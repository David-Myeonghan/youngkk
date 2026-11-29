import { test, expect } from "vitest";
import { mkdtempSync, mkdirSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { writeBuild } from "./write-build";

// 단어는 서버가 DB 에서 /words.<로케일>.json 으로 준다. 같은 이름의 정적 파일이 있으면 그 라우트를 가리므로 만들지 않는다.
test("설정 파일과 index.html 만 쓰고 단어 파일은 쓰지 않는다", () => {
  const root = mkdtempSync(join(tmpdir(), "yk-"));
  mkdirSync(join(root, "config/remote"), { recursive: true });
  writeFileSync(join(root, "config/remote/ko-KR.json"), JSON.stringify({
    version: 1, features: { report: true, ask: false, ads: false }, experiments: [], api: "/api",
  }));
  const out = join(root, "dist");
  const written = writeBuild(root, out);
  expect(written.map(f => f.slice(out.length + 1)).sort()).toEqual(["config.ko-KR.json", "index.html"]);
  expect(readdirSync(out).sort()).toEqual(["config.ko-KR.json", "index.html"]);
  expect(existsSync(join(out, "words.ko-KR.json"))).toBe(false);
});
