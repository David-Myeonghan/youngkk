import { describe, expect, it } from "vitest";
import { fallbackStore } from "../../../quiz-state/fallbackStore";
import { brokenStore, memoryStore } from "../testing/memoryStore";
import { USAGE_CONSENT_KEY, USAGE_GRANTED_AT_KEY, loadUsageConsent, loadUsageGrantedAt, roundTrackable, saveUsageConsent } from "./usage";

const NOW = 1_700_000_000_000;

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
    saveUsageConsent(store, value, NOW);
    expect(loadUsageConsent(store)).toBe(value);
  });

  it("unasked 로 되돌리면 키를 지운다", () => {
    const store = memoryStore();
    saveUsageConsent(store, "granted", NOW);
    saveUsageConsent(store, "unasked", NOW);
    expect(store.data.has(USAGE_CONSENT_KEY)).toBe(false);
    expect(loadUsageConsent(store)).toBe("unasked");
  });

  it("저장소가 던지면 unasked 이고, 저장은 조용히 실패한다 (동의를 모르면 보내지 않는 쪽)", () => {
    expect(loadUsageConsent(brokenStore)).toBe("unasked");
    expect(() => saveUsageConsent(brokenStore, "granted", NOW)).not.toThrow();
    expect(loadUsageGrantedAt(brokenStore)).toBeNull();
  });

  it("granted 가 저장된 뒤 denied 쓰기가 실패해도 granted 가 남지 않는다 (먼저 지운다)", () => {
    const disk = memoryStore({ [USAGE_CONSENT_KEY]: "granted" });
    const failingSet = { ...disk, set: brokenStore.set };
    saveUsageConsent(failingSet, "denied", NOW);
    expect(disk.data.has(USAGE_CONSENT_KEY)).toBe(false);
    expect(loadUsageConsent(failingSet)).toBe("unasked");
  });

  it("기기 저장소(fallbackStore)에서도: 이번 실행은 denied, 다음 실행은 unasked — granted 로 돌아가지 않는다", () => {
    const disk = memoryStore({ [USAGE_CONSENT_KEY]: "granted" });
    const thisRun = fallbackStore(() => ({ ...disk, set: brokenStore.set }));
    saveUsageConsent(thisRun, "denied", NOW);
    expect(loadUsageConsent(thisRun)).toBe("denied");
    const nextRun = fallbackStore(() => disk);
    expect(loadUsageConsent(nextRun)).toBe("unasked");
  });

  it("「보내기」는 고른 시각을 같이 적고, 다른 값으로 바꾸면 그 시각도 지운다", () => {
    expect(USAGE_GRANTED_AT_KEY).toBe("yk.consent.usage-granted-at.v1");
    const store = memoryStore();
    saveUsageConsent(store, "granted", NOW);
    expect(loadUsageGrantedAt(store)).toBe(NOW);
    saveUsageConsent(store, "denied", NOW + 1);
    expect(store.data.has(USAGE_GRANTED_AT_KEY)).toBe(false);
    expect(loadUsageGrantedAt(store)).toBeNull();
    saveUsageConsent(store, "granted", NOW + 2);
    saveUsageConsent(store, "unasked", NOW + 3);
    expect(store.data.has(USAGE_GRANTED_AT_KEY)).toBe(false);
  });

  it.each(["", "abc", "-5", "1.5", "1e12", "99999999999999999999"])("고른 시각이 깨졌으면(%j) 없는 것으로 읽는다", (raw) => {
    expect(loadUsageGrantedAt(memoryStore({ [USAGE_CONSENT_KEY]: "granted", [USAGE_GRANTED_AT_KEY]: raw }))).toBeNull();
  });

  it("동의가 granted 가 아니면 남아 있던 시각도 읽지 않는다", () => {
    expect(loadUsageGrantedAt(memoryStore({ [USAGE_GRANTED_AT_KEY]: String(NOW) }))).toBeNull();
    expect(loadUsageGrantedAt(memoryStore({ [USAGE_CONSENT_KEY]: "denied", [USAGE_GRANTED_AT_KEY]: String(NOW) }))).toBeNull();
  });
});

describe("판을 기록해도 되는지", () => {
  it("「보내기」를 고른 뒤(같은 시각 포함)에 시작한 판만", () => {
    expect(roundTrackable(NOW, NOW)).toBe(true);
    expect(roundTrackable(NOW + 1, NOW)).toBe(true);
    expect(roundTrackable(NOW - 1, NOW)).toBe(false);
  });

  it("고른 시각이 없으면 어떤 판도 아니다", () => {
    expect(roundTrackable(NOW, null)).toBe(false);
  });
});
