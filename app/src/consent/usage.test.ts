import { describe, expect, it } from "vitest";
import { brokenStore, memoryStore } from "../testing/memoryStore";
import { USAGE_CONSENT_KEY, loadUsageConsent, saveUsageConsent } from "./usage";

describe("사용 기록 동의", () => {
  it("기본은 unasked", () => {
    expect(USAGE_CONSENT_KEY).toBe("yk.consent.usage.v1");
    expect(loadUsageConsent(memoryStore())).toBe("unasked");
  });

  it.each(["yes", "true", "GRANTED", "", "unasked"])("모르는 값은 unasked: %j", (raw) => {
    expect(loadUsageConsent(memoryStore({ [USAGE_CONSENT_KEY]: raw }))).toBe("unasked");
  });

  it.each(["granted", "denied"] as const)("%s 는 저장한 대로 읽는다", (value) => {
    const store = memoryStore();
    saveUsageConsent(store, value);
    expect(loadUsageConsent(store)).toBe(value);
  });

  it("unasked 로 되돌리면 키를 지운다", () => {
    const store = memoryStore();
    saveUsageConsent(store, "granted");
    saveUsageConsent(store, "unasked");
    expect(store.data.has(USAGE_CONSENT_KEY)).toBe(false);
    expect(loadUsageConsent(store)).toBe("unasked");
  });

  it("저장소가 던지면 unasked 이고, 저장은 조용히 실패한다 (동의를 모르면 보내지 않는 쪽)", () => {
    expect(loadUsageConsent(brokenStore)).toBe("unasked");
    expect(() => saveUsageConsent(brokenStore, "granted")).not.toThrow();
  });
});
