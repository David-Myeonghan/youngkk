import { describe, expect, it } from "vitest";
import { cancelWeekly, readStatus, REMINDER_BODY, REMINDER_TITLE, REMINDER_TRIGGER, scheduleWeekly } from "./notify";
import { fakeNotify } from "./testing/fakeNotify";

describe("notify: 글과 시각", () => {
  it("제목 「뭔말이야」, 글 「이번 주 요즘 말 한 판 어때요?」, 매주 월요일(weekday 2, 일요일이 1) 9시 0분 (뜻: 요일 · 시각 · 문구가 바뀌면 잡힘)", () => {
    expect(REMINDER_TITLE).toBe("뭔말이야");
    expect(REMINDER_BODY).toBe("이번 주 요즘 말 한 판 어때요?");
    expect(REMINDER_TRIGGER).toEqual({ type: "weekly", weekday: 2, hour: 9, minute: 0 });
  });
});

describe("notify: readStatus", () => {
  it.each([
    [true, true],
    [true, false],
    [false, false],
    [false, true],
  ])("권한 %s, 예약 %s 를 그대로 알린다", async (granted, scheduled) => {
    const { deps } = fakeNotify({ granted, scheduled });
    expect(await readStatus(deps)).toEqual({ granted, scheduled });
  });

  it("권한을 묻지 않고 예약도 건드리지 않는다 (뜻: 상태 읽기가 권한을 물으면 잡힘)", async () => {
    const { deps, log } = fakeNotify({ granted: false, grantsOnRequest: true });
    await readStatus(deps);
    expect(log).toEqual(["permission", "isScheduled"]);
  });
});

describe("notify: scheduleWeekly", () => {
  it("한 곳의 글과 월요일 9시로 하나를 건다", async () => {
    const { deps, state } = fakeNotify({ granted: true });
    await scheduleWeekly(deps);
    expect(state.schedules).toEqual([
      { content: { title: "뭔말이야", body: "이번 주 요즘 말 한 판 어때요?" }, trigger: { type: "weekly", weekday: 2, hour: 9, minute: 0 } },
    ]);
    expect(state.live).toBe(1);
  });

  it("걸린 것이 있으면 먼저 한 번 지우고 건다 (뜻: 지우기를 빼면 둘이 됨)", async () => {
    const { deps, log, state } = fakeNotify({ granted: true, scheduled: true });
    await scheduleWeekly(deps);
    expect(log.filter((x) => x === "cancel")).toHaveLength(1);
    expect(log.indexOf("cancel")).toBeLessThan(log.indexOf("schedule"));
    expect(state.live).toBe(1);
  });

  it("걸린 것이 없으면 기기 cancel 을 부르지 않는다", async () => {
    const { deps, log } = fakeNotify({ granted: true, scheduled: false });
    await scheduleWeekly(deps);
    expect(log).not.toContain("cancel");
  });

  it("권한을 묻지 않는다(묻는 것은 turnOn 의 몫)", async () => {
    const { deps, log } = fakeNotify({ granted: true });
    await scheduleWeekly(deps);
    expect(log).not.toContain("request");
    expect(log).not.toContain("permission");
  });

  it("지우기가 던지면 새로 걸지 않고 던진다 (뜻: 오류를 삼키고 걸면 둘이 됨)", async () => {
    const { deps, state } = fakeNotify({ granted: true, scheduled: true, fail: { cancel: true } });
    await expect(scheduleWeekly(deps)).rejects.toThrow();
    expect(state.schedules).toEqual([]);
    expect(state.live).toBe(1);
  });
});

describe("notify: cancelWeekly", () => {
  it("걸린 것을 지운다", async () => {
    const { deps, state } = fakeNotify({ granted: true, scheduled: true });
    await cancelWeekly(deps);
    expect(state.live).toBe(0);
  });

  it("걸린 것이 없으면 기기 cancel 을 부르지 않는다", async () => {
    const { deps, log } = fakeNotify({ granted: true, scheduled: false });
    await cancelWeekly(deps);
    expect(log).not.toContain("cancel");
  });

  it("권한을 묻지 않는다", async () => {
    const { deps, log } = fakeNotify({ granted: false, scheduled: true });
    await cancelWeekly(deps);
    expect(log).not.toContain("request");
  });
});
