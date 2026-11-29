import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { THEME } from "./theme";

// 웹 테마 파일은 vanilla-extract 가 빌드 때 읽는 파일이라 node 에서 불러오지 않고 글로 읽는다.
const web = readFileSync(fileURLToPath(new URL("../../web/src/styles/theme.css.ts", import.meta.url)), "utf8");

const lightBlock = /color:\s*\{([^}]*)\}/.exec(web)?.[1] ?? "";
const light = Object.fromEntries([...lightBlock.matchAll(/(\w+):\s*"(#[0-9a-f]{6})"/g)].map((m) => [m[1], m[2]]));
const dark = Object.fromEntries([...web.matchAll(/\[vars\.color\.(\w+)\]:\s*"(#[0-9a-f]{6})"/g)].map((m) => [m[1], m[2]]));

describe("THEME", () => {
  it("웹 테마 파일에서 색 13개씩을 읽었다", () => {
    expect(Object.keys(light)).toHaveLength(13);
    expect(Object.keys(dark)).toHaveLength(13);
  });

  it("밝은 색은 웹과 같다", () => {
    expect(THEME.light).toEqual(light);
  });

  it("어두운 색은 웹과 같다", () => {
    expect(THEME.dark).toEqual(dark);
  });
});
