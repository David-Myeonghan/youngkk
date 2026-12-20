import { describe, expect, it } from "vitest";
import { devToolsEnabled } from "./gate";

describe("devToolsEnabled", () => {
  it("개발 빌드는 늘 보인다", () => {
    expect(devToolsEnabled({ dev: true, flag: undefined, sandbox: false })).toBe(true);
  });

  it("릴리스는 testflight 깃발 + sandbox 둘 다일 때만", () => {
    expect(devToolsEnabled({ dev: false, flag: "testflight", sandbox: true })).toBe(true);
    expect(devToolsEnabled({ dev: false, flag: "testflight", sandbox: false })).toBe(false);
    expect(devToolsEnabled({ dev: false, flag: undefined, sandbox: true })).toBe(false);
    expect(devToolsEnabled({ dev: false, flag: "TestFlight", sandbox: true })).toBe(false);
  });
});
