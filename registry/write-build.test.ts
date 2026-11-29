import { test, expect } from "vitest";
import { mkdtempSync, mkdirSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { writeBuild } from "./write-build";
import { sampleWord } from "./testkit";

function repo(data: string) {
  const root = mkdtempSync(join(tmpdir(), "yk-"));
  mkdirSync(join(root, "words/ko-KR"), { recursive: true });
  writeFileSync(join(root, "words/ko-KR/gatsaeng.json"), data);
  return root;
}
// 단어는 서버가 DB 에서 /words.<로케일>.json 으로 준다. 같은 이름의 정적 파일이 있으면 그 라우트를 가리므로 만들지 않는다.
test("단어 파일은 쓰지 않고 index.html 은 쓴다", () => {
  const root = repo(JSON.stringify(sampleWord()));
  mkdirSync(join(root, "words/en-US"));
  const out = join(root, "dist");
  const written = writeBuild(root, out);
  expect(written.filter(f => f.includes("words."))).toEqual([]);
  expect(existsSync(join(out, "words.ko-KR.json"))).toBe(false);
  expect(existsSync(join(out, "words.en-US.json"))).toBe(false);
  expect(existsSync(join(out, "index.html"))).toBe(true);
});
test("단어 파일의 형식이 틀리면 여전히 던진다", () => {
  const root = repo("{ not json");
  expect(() => writeBuild(root, join(root, "dist"))).toThrow();
});
