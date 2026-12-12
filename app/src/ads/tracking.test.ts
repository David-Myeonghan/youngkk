import { describe, expect, it } from "vitest";
import { askTrackingUntilAnswered, TRACKING_RETRY_DELAYS_MS, type TrackingDeps, type TrackingStatus } from "./tracking";

/** 시스템 추적 창 흉내. request 가 돌려줄 답을 차례로 꺼내고, 일어난 일을 순서대로 적는다. */
function fake(initial: TrackingStatus, answers: TrackingStatus[]) {
  const log: string[] = [];
  const queue = [...answers];
  const deps: TrackingDeps = {
    status: async () => initial,
    request: async () => {
      log.push("request");
      return queue.shift() ?? "undetermined";
    },
    waitUntilActive: async () => {
      log.push("wait");
    },
    sleep: async (ms) => {
      log.push(`sleep ${ms}`);
    },
  };
  return { deps, log, requests: () => log.filter((entry) => entry === "request").length, sleeps: () => log.filter((entry) => entry.startsWith("sleep")) };
}

describe("askTrackingUntilAnswered — 창 없이 끝나면 다시 묻는다", () => {
  it("이미 허용했으면 묻지 않고 true (뜻: 답한 사람에게 또 창을 청하면 잡힘)", async () => {
    const app = fake("granted", []);
    expect(await askTrackingUntilAnswered(app.deps)).toBe(true);
    expect(app.requests()).toBe(0);
  });

  it("이미 거부했으면 묻지 않고 false", async () => {
    const app = fake("denied", []);
    expect(await askTrackingUntilAnswered(app.deps)).toBe(false);
    expect(app.requests()).toBe(0);
  });

  it("첫 요청에 허용하면 한 번만 묻고 기다리지 않는다", async () => {
    const app = fake("undetermined", ["granted"]);
    expect(await askTrackingUntilAnswered(app.deps)).toBe(true);
    expect(app.requests()).toBe(1);
    expect(app.sleeps()).toEqual([]);
  });

  it("창 없이 두 번 끝나고 세 번째에 거부하면 세 번 묻고 false (뜻: 창 없이 끝난 요청을 거부로 보고 멈추면 잡힘)", async () => {
    const app = fake("undetermined", ["undetermined", "undetermined", "denied"]);
    expect(await askTrackingUntilAnswered(app.deps)).toBe(false);
    expect(app.requests()).toBe(3);
    expect(app.sleeps()).toEqual(["sleep 600", "sleep 1500"]);
  });

  it("끝까지 창 없이 끝나면 간격을 다 쓰고 false (뜻: 끝없이 다시 묻거나 간격 없이 몰아 물으면 잡힘)", async () => {
    const app = fake("undetermined", []);
    expect(await askTrackingUntilAnswered(app.deps)).toBe(false);
    expect(app.requests()).toBe(TRACKING_RETRY_DELAYS_MS.length + 1);
    expect(app.sleeps()).toEqual(TRACKING_RETRY_DELAYS_MS.map((ms) => `sleep ${ms}`));
  });

  it("묻기 전마다 앱이 앞에 오기를 기다린다 (뜻: 뒤에 있을 때 다시 청해 또 창 없이 끝나면 잡힘)", async () => {
    const app = fake("undetermined", ["undetermined", "granted"]);
    await askTrackingUntilAnswered(app.deps);
    expect(app.log).toEqual(["wait", "request", "sleep 600", "wait", "request"]);
  });

  it("간격은 0.6 · 1.5 · 3 · 5 · 8초다", () => {
    expect(TRACKING_RETRY_DELAYS_MS).toEqual([600, 1500, 3000, 5000, 8000]);
  });

  it("요청이 던지면 그대로 던진다(동의 흐름이 거부로 처리한다)", async () => {
    const deps: TrackingDeps = { ...fake("undetermined", []).deps, request: async () => { throw new Error("att"); } };
    await expect(askTrackingUntilAnswered(deps)).rejects.toThrow("att");
  });
});
