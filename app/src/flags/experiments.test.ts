import { describe, expect, it } from "vitest";
import { brokenStore as broken, memoryStore as memory } from "../testing/memoryStore";
import { chooseRound, chooseVariant, FUNNY_WRONG, loadOverride, RESULT_COPY_FLAG, saveOverride, SHARE_LABEL } from "./experiments";
import { INSTALL_KEY, installSeed } from "./installSeed";
import type { Flags } from "./remoteFlags";

const split = (experiment = "funny-wrong-1"): Flags => ({ "funny-wrong": { state: "split", experiment } });
const funny = (flags: Flags, seed: string, override: "auto" | "on" | "off") => chooseVariant(flags, FUNNY_WRONG, seed, override);

describe("chooseVariant", () => {
  it("flag 가 없거나 모두 A 면 a 이고 실험 칸이 없다", () => {
    expect(funny({}, "s", "auto")).toEqual({ variant: "on" });
    expect(funny({ "funny-wrong": { state: "all_a" } }, "s", "auto")).toEqual({ variant: "on" });
  });

  it("모두 B 면 b 이고 실험 칸이 없다", () => {
    expect(funny({ "funny-wrong": { state: "all_b" } }, "s", "auto")).toEqual({ variant: "off" });
  });

  it("반반이면 같은 설치 값은 늘 같은 변형이고, 실험 칸에 이름과 변형이 들어간다", () => {
    const first = funny(split(), "seed-123", "auto");
    for (let i = 0; i < 5; i++) expect(funny(split(), "seed-123", "auto")).toEqual(first);
    expect(first.arm).toEqual({ exp: "funny-wrong-1", variant: first.variant });
  });

  it("반반이면 설치 값 1,000개가 거의 반반으로 갈린다", () => {
    let on = 0;
    for (let i = 0; i < 1000; i++) if (funny(split(), `seed-${i}`, "auto").variant === "on") on++;
    expect(on).toBeGreaterThan(450);
    expect(on).toBeLessThan(550);
  });

  it("실험 이름이 바뀌면(다시 연 실험) 배정을 새로 한다", () => {
    const changed = Array.from({ length: 200 }, (_, i) => `seed-${i}`).filter(
      (s) => funny(split("funny-wrong-1"), s, "auto").variant !== funny(split("funny-wrong-2"), s, "auto").variant,
    );
    expect(changed.length).toBeGreaterThan(50);
  });

  it("강제는 상태와 상관없이 먹고, 반반이면 실험 칸이 생긴다(forced 는 chooseRound 가 판 전체에 붙인다)", () => {
    expect(funny({}, "s", "off")).toEqual({ variant: "off" });
    expect(funny({ "funny-wrong": { state: "all_b" } }, "s", "on")).toEqual({ variant: "on" });
    expect(funny(split(), "s", "off")).toEqual({ variant: "off", arm: { exp: "funny-wrong-1", variant: "off" } });
  });
});

describe("chooseRound", () => {
  const all: Flags = {
    "funny-wrong": { state: "split", experiment: "funny-wrong-2" },
    "share-label": { state: "split", experiment: "share-label-1" },
    "result-copy": { state: "split", experiment: "result-copy-1" },
  };

  it("flag 가 없으면 지금 화면 그대로이고 실험 칸이 없다", () => {
    expect(chooseRound({}, "s")).toEqual({ funnyWrong: true, shareLabel: "share", resultCopy: "now", arms: [] });
  });

  it("모두 B 면 바꾼 화면이고 실험 칸이 없다", () => {
    const b: Flags = { "funny-wrong": { state: "all_b" }, "share-label": { state: "all_b" }, "result-copy": { state: "all_b" } };
    expect(chooseRound(b, "s")).toEqual({ funnyWrong: false, shareLabel: "quiz", resultCopy: "new", arms: [] });
  });

  it("셋 다 반반이면 실험 칸 셋이 판에 싣는 순서로 들어가고, 화면 값은 각 칸의 변형을 따른다", () => {
    const choice = chooseRound(all, "seed-7");
    expect(choice.arms.map((a) => a.exp)).toEqual(["funny-wrong-2", "share-label-1", "result-copy-1"]);
    expect(choice.funnyWrong).toBe(choice.arms[0]?.variant === "on");
    expect(choice.shareLabel).toBe(choice.arms[1]?.variant);
    expect(choice.resultCopy).toBe(choice.arms[2]?.variant);
  });

  it("실험끼리의 배정은 따로다(공유 버튼 글 B 인 기기가 웃긴 오답에서도 B 로 몰리지 않는다)", () => {
    const both = { bb: 0, bOnly: 0 };
    for (let i = 0; i < 1000; i++) {
      const c = chooseRound(all, `seed-${i}`);
      if (c.shareLabel !== "quiz") continue;
      if (c.funnyWrong) both.bOnly++;
      else both.bb++;
    }
    expect(both.bb).toBeGreaterThan(180);
    expect(both.bOnly).toBeGreaterThan(180);
  });

  it("반반인 것만 실험 칸이 생긴다", () => {
    const choice = chooseRound({ "share-label": { state: "split", experiment: "share-label-1" } }, "s");
    expect(choice.arms).toEqual([{ exp: "share-label-1", variant: choice.shareLabel }]);
    expect(choice.funnyWrong).toBe(true);
    expect(choice.resultCopy).toBe("now");
  });

  it("강제는 그 실험의 화면에만 먹고, 모르는 강제값은 자동으로 본다", () => {
    const auto = chooseRound(all, "s");
    const choice = chooseRound(all, "s", (def) => (def.flag === "share-label" ? "quiz" : def.flag === "result-copy" ? "weird" : "auto"));
    expect(choice.shareLabel).toBe("quiz");
    expect(choice.funnyWrong).toBe(auto.funnyWrong);
    expect(choice.resultCopy).toBe(auto.resultCopy);
  });

  it("강제가 하나라도 있으면 그 판의 실험 칸 전부가 forced(통계에서 판이 통째로 빠진다)", () => {
    const choice = chooseRound(all, "s", (def) => (def.flag === "share-label" ? "quiz" : "auto"));
    expect(choice.arms.map((a) => a.forced)).toEqual([true, true, true]);
    expect(choice.arms[1]).toEqual({ exp: "share-label-1", variant: "quiz", forced: true });
  });

  it("모두 A 인 실험만 강제해도 반반인 다른 실험의 칸이 forced 가 된다", () => {
    const flags: Flags = { "funny-wrong": { state: "split", experiment: "funny-wrong-2" }, "share-label": { state: "all_a" } };
    const choice = chooseRound(flags, "s", (def) => (def.flag === "share-label" ? "quiz" : "auto"));
    expect(choice.shareLabel).toBe("quiz");
    expect(choice.arms).toHaveLength(1);
    expect(choice.arms[0]).toMatchObject({ exp: "funny-wrong-2", forced: true });
  });

  it("강제가 없으면 forced 가 붙지 않는다", () => {
    expect(chooseRound(all, "s").arms.every((a) => a.forced === undefined)).toBe(true);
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
  it("그 실험의 변형 이름만 저장하고 auto 는 지운다. 모르는 값 · 막힌 저장소는 auto", () => {
    const store = memory();
    saveOverride(store, FUNNY_WRONG, "off");
    expect(loadOverride(store, FUNNY_WRONG)).toBe("off");
    saveOverride(store, FUNNY_WRONG, "auto");
    expect(store.data.has(FUNNY_WRONG.overrideKey)).toBe(false);
    expect(loadOverride(memory({ [FUNNY_WRONG.overrideKey]: "maybe" }), FUNNY_WRONG)).toBe("auto");
    expect(loadOverride(memory({ [SHARE_LABEL.overrideKey]: "on" }), SHARE_LABEL)).toBe("auto");
    expect(loadOverride(broken, FUNNY_WRONG)).toBe("auto");
    expect(() => saveOverride(broken, FUNNY_WRONG, "on")).not.toThrow();
  });

  it("저장 키는 실험마다 다르고, 웃긴 오답은 1.0.0 의 키 그대로다", () => {
    expect(FUNNY_WRONG.overrideKey).toBe("yk.devtools.funny-wrong.v1");
    expect(new Set([FUNNY_WRONG.overrideKey, SHARE_LABEL.overrideKey, RESULT_COPY_FLAG.overrideKey]).size).toBe(3);
  });
});
