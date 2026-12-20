import { describe, expect, it } from "vitest";
import { chooseFunnyWrong } from "../flags/funnyWrong";
import { devToolsStatus } from "./model";

describe("devToolsStatus", () => {
  it("받은 값이 없으면 모두 A 로 적는다", () => {
    expect(devToolsStatus({}, "s")).toBe("서버: 받은 값 없음(모두 A) · 자동이면 이 기기: 켬");
  });

  it("모두 B · 반반을 적고, 반반이면 이 기기의 배정을 보인다", () => {
    expect(devToolsStatus({ "funny-wrong": { state: "all_b" } }, "s")).toBe("서버: 모두 B(끔) · 자동이면 이 기기: 끔");
    const flags = { "funny-wrong": { state: "split", experiment: "funny-wrong-3" } } as const;
    const mine = chooseFunnyWrong(flags, "seed-1", "auto").funnyWrong ? "켬" : "끔";
    expect(devToolsStatus(flags, "seed-1")).toBe(`서버: 반반 · funny-wrong-3 · 자동이면 이 기기: ${mine}`);
  });
});
