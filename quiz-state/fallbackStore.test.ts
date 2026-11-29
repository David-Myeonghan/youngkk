import { describe, expect, it, vi } from "vitest";
import { fallbackStore, type SyncBacking } from "./fallbackStore";

const backing = (): SyncBacking & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return { data, get: (k) => data.get(k) ?? null, set: (k, v) => void data.set(k, v), remove: (k) => void data.delete(k) };
};
const boom = (): never => {
  throw new Error("디스크 가득");
};

describe("fallbackStore", () => {
  it("평소에는 기기 저장소에 읽고 쓴다", () => {
    const disk = backing();
    const store = fallbackStore(() => disk);
    store.set("k", "v");
    expect(disk.data.get("k")).toBe("v");
    expect(store.get("k")).toBe("v");
    store.remove("k");
    expect(disk.data.has("k")).toBe(false);
    expect(store.get("k")).toBeNull();
  });

  it("기기 저장소를 처음 쓸 때 한 번만 연다", () => {
    const open = vi.fn(backing);
    const store = fallbackStore(open);
    expect(open).not.toHaveBeenCalled();
    store.get("a");
    store.set("a", "1");
    expect(open).toHaveBeenCalledTimes(1);
  });

  it.each([null, undefined])("저장소가 없으면(%j) 메모리로만 돈다", (none) => {
    const store = fallbackStore(() => none);
    store.set("k", "v");
    expect(store.get("k")).toBe("v");
  });

  it("열다 던지면 메모리로만 돈다 (앱은 죽지 않는다)", () => {
    const store = fallbackStore(boom);
    expect(store.get("k")).toBeNull();
    store.set("k", "v");
    expect(store.get("k")).toBe("v");
    store.remove("k");
    expect(store.get("k")).toBeNull();
  });

  it("쓰다 던지면 그 키만 메모리에 둔다", () => {
    const disk = { ...backing(), set: boom };
    const store = fallbackStore(() => disk);
    expect(() => store.set("k", "v")).not.toThrow();
    expect(store.get("k")).toBe("v");
  });

  it("읽다 던지면 null", () => {
    const store = fallbackStore(() => ({ ...backing(), get: boom }));
    expect(store.get("k")).toBeNull();
  });

  it("지우다 던지면 그 키를 없는 것으로 본다 (디스크의 옛 값을 다시 읽지 않는다)", () => {
    const disk = { ...backing(), remove: boom };
    disk.data.set("k", "old");
    const store = fallbackStore(() => disk);
    expect(() => store.remove("k")).not.toThrow();
    expect(store.get("k")).toBeNull();
  });

  it("메모리에 둔 키도 나중에 디스크 쓰기가 되면 디스크 값을 따른다", () => {
    let fail = true;
    const disk = backing();
    const store = fallbackStore(() => ({ ...disk, set: (k, v) => (fail ? boom() : disk.set(k, v)) }));
    store.set("k", "mem");
    fail = false;
    store.set("k", "disk");
    expect(disk.data.get("k")).toBe("disk");
    expect(store.get("k")).toBe("disk");
  });
});
