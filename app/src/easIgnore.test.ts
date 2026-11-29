import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// EAS 는 저장소 루트에 .easignore 가 있으면 모든 .gitignore 대신 그것만 본다(https://docs.expo.dev/build-reference/easignore/).
// 두 목록이 어긋나면 빌드 서버에 올라가는 파일이 조용히 달라지므로, .easignore 는 .gitignore 에서
// 꾸러미 단어 규칙만 빼고 맨 끝에 그 파일을 다시 넣는 줄 하나를 더한 것이어야 한다.
const ROOT = join(import.meta.dirname, "..", "..");
const WORD_RULE = "app/assets/words.*.json";
const RE_INCLUDE = `!${WORD_RULE}`;

const rules = (name: string): string[] =>
  readFileSync(join(ROOT, name), "utf8")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "" && !line.startsWith("#"));

describe(".easignore", () => {
  it(".gitignore 는 꾸러미 단어 파일을 저장소에서 뺀다", () => {
    expect(rules(".gitignore")).toContain(WORD_RULE);
  });

  it(".gitignore 의 규칙에서 꾸러미 단어 규칙만 빼고, 그 파일을 다시 넣는 줄을 맨 끝에 하나 더한 것이다", () => {
    const expected = [...rules(".gitignore").filter((line) => line !== WORD_RULE), RE_INCLUDE];
    expect(rules(".easignore")).toEqual(expected);
  });
});
