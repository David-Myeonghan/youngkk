import { describe, expect, it } from "vitest";
import { coveredBelow } from "./scrollEdge";

describe("coveredBelow", () => {
  it("내용이 화면보다 짧으면 깔리지 않는다", () => {
    expect(coveredBelow(500, 0, 600)).toBe(false);
  });
  it("내용이 화면보다 길고 끝까지 내리지 않았으면 깔린다", () => {
    expect(coveredBelow(900, 0, 600)).toBe(true);
    expect(coveredBelow(900, 250, 600)).toBe(true);
  });
  it("끝까지 내리면(되튐으로 더 내려가도) 깔리지 않는다", () => {
    expect(coveredBelow(900, 300, 600)).toBe(false);
    expect(coveredBelow(900, 340, 600)).toBe(false);
  });
  it("1pt 이하의 차이는 반올림 오차로 본다", () => {
    expect(coveredBelow(600.5, 0, 600)).toBe(false);
    expect(coveredBelow(601, 0, 600)).toBe(false);
    expect(coveredBelow(601.5, 0, 600)).toBe(true);
  });
  it("화면 높이를 아직 모르면(0) 깔리지 않은 것으로 본다", () => {
    expect(coveredBelow(900, 0, 0)).toBe(false);
  });
});
