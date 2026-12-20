import { describe, expect, it } from "vitest";
import type { KeyValue } from "../../../quiz-state/progress";
import { chooseFunnyWrong, INSTALL_KEY, installSeed, loadOverride, OVERRIDE_KEY, saveOverride } from "./funnyWrong";
import type { Flags } from "./remoteFlags";

const memory = (init: Record<string, string> = {}): KeyValue & { data: Map<string, string> } => {
  const data = new Map(Object.entries(init));
  return { data, get: (k) => data.get(k) ?? null, set: (k, v) => void data.set(k, v), remove: (k) => void data.delete(k) };
};
const broken: KeyValue = {
  get: () => { throw new Error("get"); },
  set: () => { throw new Error("set"); },
  remove: () => { throw new Error("remove"); },
};

const split = (experiment = "funny-wrong-1"): Flags => ({ "funny-wrong": { state: "split", experiment } });

describe("chooseFunnyWrong", () => {
  it("flag 가 없거나 모두 A 면 섞고 실험 칸이 없다", () => {
    expect(chooseFunnyWrong({}, "s", "auto")).toEqual({ funnyWrong: true });
    expect(chooseFunnyWrong({ "funny-wrong": { state: "all_a" } }, "s", "auto")).toEqual({ funnyWrong: true });
  });

  it("모두 B 면 안 섞고 실험 칸이 없다", () => {
    expect(chooseFunnyWrong({ "funny-wrong": { state: "all_b" } }, "s", "auto")).toEqual({ funnyWrong: false });
  });

  it("반반이면 같은 설치 값은 늘 같은 변형이고, 실험 칸에 이름과 변형이 들어간다", () => {
    const first = chooseFunnyWrong(split(), "seed-123", "auto");
    for (let i = 0; i < 5; i++) expect(chooseFunnyWrong(split(), "seed-123", "auto")).toEqual(first);
    expect(first.arm?.exp).toBe("funny-wrong-1");
    expect(first.funnyWrong).toBe(first.arm?.variant === "on");
    expect(first.arm && "forced" in first.arm).toBe(false);
  });

  it("반반이면 설치 값 1,000개가 거의 반반으로 갈린다", () => {
    let on = 0;
    for (let i = 0; i < 1000; i++) if (chooseFunnyWrong(split(), `seed-${i}`, "auto").arm?.variant === "on") on++;
    expect(on).toBeGreaterThan(450);
    expect(on).toBeLessThan(550);
  });

  it("실험 이름이 바뀌면(다시 연 실험) 배정을 새로 한다", () => {
    const changed = Array.from({ length: 200 }, (_, i) => `seed-${i}`).filter(
      (s) => chooseFunnyWrong(split("funny-wrong-1"), s, "auto").arm?.variant !== chooseFunnyWrong(split("funny-wrong-2"), s, "auto").arm?.variant,
    );
    expect(changed.length).toBeGreaterThan(50);
  });

  it("강제는 상태와 상관없이 먹고, 반반일 때만 실험 칸에 forced 가 붙는다", () => {
    expect(chooseFunnyWrong({}, "s", "off")).toEqual({ funnyWrong: false });
    expect(chooseFunnyWrong({ "funny-wrong": { state: "all_b" } }, "s", "on")).toEqual({ funnyWrong: true });
    expect(chooseFunnyWrong(split(), "s", "off")).toEqual({ funnyWrong: false, arm: { exp: "funny-wrong-1", variant: "off", forced: true } });
    expect(chooseFunnyWrong(split(), "s", "on")).toEqual({ funnyWrong: true, arm: { exp: "funny-wrong-1", variant: "on", forced: true } });
  });
});

describe("installSeed", () => {
  it("처음에 만들어 보관하고 다음엔 그 값을 쓴다", () => {
    const store = memory();
    let n = 0;
    const newId = () => `id-${++n}`;
    expect(installSeed(store, newId)).toBe("id-1");
    expect(installSeed(store, newId)).toBe("id-1");
    expect(store.data.get(INSTALL_KEY)).toBe("id-1");
  });

  it("저장소가 막혀도 값을 준다", () => {
    expect(installSeed(broken, () => "x")).toBe("x");
  });
});

describe("override", () => {
  it("on · off 만 저장하고 auto 는 지운다. 모르는 값 · 막힌 저장소는 auto", () => {
    const store = memory();
    saveOverride(store, "off");
    expect(loadOverride(store)).toBe("off");
    saveOverride(store, "auto");
    expect(store.data.has(OVERRIDE_KEY)).toBe(false);
    expect(loadOverride(memory({ [OVERRIDE_KEY]: "maybe" }))).toBe("auto");
    expect(loadOverride(broken)).toBe("auto");
    expect(() => saveOverride(broken, "on")).not.toThrow();
  });
});
