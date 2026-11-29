import { describe, expect, it } from "vitest";
import { isRoundCompleted, markRoundCompleted, COMPLETED_KEY } from "./completed";
import type { KeyValue } from "./progress";

const memoryStore = (): KeyValue => {
  const data = new Map<string, string>();
  return { get: (k) => data.get(k) ?? null, set: (k, v) => void data.set(k, v), remove: (k) => void data.delete(k) };
};

describe("markRoundCompleted", () => {
  it("판마다 처음 한 번만 true", () => {
    const store = memoryStore();
    expect(markRoundCompleted(store, "r1")).toBe(true);
    expect(markRoundCompleted(store, "r1")).toBe(false);
    expect(markRoundCompleted(store, "r2")).toBe(true);
    expect(markRoundCompleted(store, "r2")).toBe(false);
  });

  it("저장소가 던지면 이번 실행 동안은 한 번만(메모리)", () => {
    const boom = () => {
      throw new Error("x");
    };
    const store: KeyValue = { get: boom, set: boom, remove: boom };
    expect(markRoundCompleted(store, "mem-1")).toBe(true);
    expect(markRoundCompleted(store, "mem-1")).toBe(false);
  });

  it("isRoundCompleted 는 적기만 보고 적지 않는다", () => {
    const store = memoryStore();
    expect(isRoundCompleted(store, "peek-1")).toBe(false);
    expect(isRoundCompleted(store, "peek-1")).toBe(false);
    expect(markRoundCompleted(store, "peek-1")).toBe(true);
    expect(isRoundCompleted(store, "peek-1")).toBe(true);
  });

  it("isRoundCompleted 는 저장소에 적힌 판을 본다 (다시 켠 뒤)", () => {
    const store = memoryStore();
    store.set(COMPLETED_KEY, "stored-1");
    expect(isRoundCompleted(store, "stored-1")).toBe(true);
    expect(isRoundCompleted(store, "other-1")).toBe(false);
  });

  it("isRoundCompleted 는 저장소가 던져도 이번 실행에 적은 판은 안다", () => {
    const boom = () => {
      throw new Error("x");
    };
    const store: KeyValue = { get: boom, set: boom, remove: boom };
    expect(isRoundCompleted(store, "mem-2")).toBe(false);
    markRoundCompleted(store, "mem-2");
    expect(isRoundCompleted(store, "mem-2")).toBe(true);
  });

  it("저장 키", () => {
    expect(COMPLETED_KEY).toBe("yk.completed.v1");
  });
});
