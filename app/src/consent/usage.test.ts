import { describe, expect, it } from "vitest";
import { fallbackStore } from "../../../quiz-state/fallbackStore";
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

  it("granted 가 저장된 뒤 denied 쓰기가 실패해도 granted 가 남지 않는다 (먼저 지운다)", () => {
    const disk = memoryStore({ [USAGE_CONSENT_KEY]: "granted" });
    const failingSet = { ...disk, set: brokenStore.set };
    saveUsageConsent(failingSet, "denied");
    expect(disk.data.has(USAGE_CONSENT_KEY)).toBe(false);
    expect(loadUsageConsent(failingSet)).toBe("unasked");
  });

  it("기기 저장소(fallbackStore)에서도: 이번 실행은 denied, 다음 실행은 unasked — granted 로 돌아가지 않는다", () => {
    const disk = memoryStore({ [USAGE_CONSENT_KEY]: "granted" });
    const thisRun = fallbackStore(() => ({ ...disk, set: brokenStore.set }));
    saveUsageConsent(thisRun, "denied");
    expect(loadUsageConsent(thisRun)).toBe("denied");
    const nextRun = fallbackStore(() => disk);
    expect(loadUsageConsent(nextRun)).toBe("unasked");
  });
});
