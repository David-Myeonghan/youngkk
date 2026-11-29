import { test, expect } from "vitest";
import { BANNED, bannedFor } from "./banned";

test("ko-KR 금지어 목록이 있다", () => {
  expect(Object.hasOwn(BANNED, "ko-KR")).toBe(true);
});
test("목록을 두지 않은 로케일은 막을 말이 없다", () => {
  expect(bannedFor("en-US", { "ko-KR": ["욕1"] })).toEqual([]);
  expect(bannedFor("ko-KR", { "ko-KR": ["욕1"] })).toEqual(["욕1"]);
});
test("Object 의 이름은 로케일로 읽지 않는다", () => {
  expect(bannedFor("constructor", {})).toEqual([]);
});
