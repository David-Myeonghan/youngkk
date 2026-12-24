import { describe, expect, it } from "vitest";
import { chooseVariant, FUNNY_WRONG, SHARE_LABEL } from "../flags/experiments";
import { devToolsStatus, overrideOptions } from "./model";

describe("devToolsStatus", () => {
  it("받은 값이 없으면 모두 A 로 적는다", () => {
    expect(devToolsStatus({}, FUNNY_WRONG, "s")).toBe("서버: 받은 값 없음(모두 A) · 자동이면 이 기기: 켬");
    expect(devToolsStatus({}, SHARE_LABEL, "s")).toBe("서버: 받은 값 없음(모두 A) · 자동이면 이 기기: 공유하기");
  });

  it("모두 B · 반반을 적고, 반반이면 이 기기의 배정을 보인다", () => {
    expect(devToolsStatus({ "funny-wrong": { state: "all_b" } }, FUNNY_WRONG, "s")).toBe("서버: 모두 B(끔) · 자동이면 이 기기: 끔");
    const flags = { "share-label": { state: "split", experiment: "share-label-3" } } as const;
    const mine = chooseVariant(flags, SHARE_LABEL, "seed-1", "auto").variant === "quiz" ? "문제 내기" : "공유하기";
    expect(devToolsStatus(flags, SHARE_LABEL, "seed-1")).toBe(`서버: 반반 · share-label-3 · 자동이면 이 기기: ${mine}`);
  });
});

describe("overrideOptions", () => {
  it("자동 · A · B 세 칸이고 키는 저장값(변형 이름)과 같다", () => {
    expect(overrideOptions(SHARE_LABEL)).toEqual([
      { key: "auto", label: "자동" },
      { key: "share", label: "공유하기" },
      { key: "quiz", label: "문제 내기" },
    ]);
  });
});
