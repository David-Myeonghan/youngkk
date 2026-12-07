import { describe, expect, it } from "vitest";
import { fakeNotify } from "../testing/fakeNotify";
import { readState, REMINDER_COPY, reminderSwitch, reminderView, rereadView, spokenAfter, turnOff, turnOn, type ReminderView } from "./model";

const OFFER: ReminderView = { kind: "offer" };
const ON: ReminderView = { kind: "on" };
const BLOCKED: ReminderView = { kind: "blocked" };
const FAILED: ReminderView = { kind: "failed" };
const HIDDEN: ReminderView = { kind: "hidden" };

describe("reminderView", () => {
  it("처음 상태를 못 읽었으면(null) hidden: 아무것도 그리지 않는다", () => {
    expect(reminderView(null, false)).toEqual(HIDDEN);
    expect(reminderView(null, true)).toEqual(HIDDEN);
  });

  it.each([
    [{ granted: true, scheduled: true }, false, ON],
    [{ granted: true, scheduled: false }, false, OFFER],
    // 아직 묻지 않은 기기도 granted:false 다. 누르기 전에는 「설정에서 켜 주세요」를 보이지 않는다.
    [{ granted: false, scheduled: false }, false, OFFER],
    // 예약은 남았는데 기기에서 알림을 꺼 둔 경우(웹과 같다).
    [{ granted: false, scheduled: true }, false, BLOCKED],
    [{ granted: true, scheduled: false }, true, FAILED],
    [{ granted: false, scheduled: false }, true, FAILED],
    // 실패했어도 예약이 실제로 걸려 있으면 그것을 보인다.
    [{ granted: true, scheduled: true }, true, ON],
  ])("%o, 실패 %s → %o", (state, lastError, view) => {
    expect(reminderView(state, lastError)).toEqual(view);
  });
});

describe("readState", () => {
  it("권한과 예약을 그대로 읽고 권한을 묻지 않는다", async () => {
    const { deps, log } = fakeNotify({ granted: true, scheduled: true });
    expect(await readState(deps)).toEqual({ granted: true, scheduled: true });
    expect(log).not.toContain("request");
  });

  it.each(["permissionGranted", "isScheduled"] as const)("%s 가 던지면 null → 처음 읽기면 hidden (앱은 죽지 않는다)", async (broken) => {
    const { deps } = fakeNotify({ granted: true, fail: { [broken]: true } });
    const state = await readState(deps);
    expect(state).toBeNull();
    expect(reminderView(state, false)).toEqual(HIDDEN);
  });
});

describe("turnOn", () => {
  it("권한이 있으면 묻지 않고 하나를 건다 → on", async () => {
    const { deps, log, state } = fakeNotify({ granted: true });
    expect(await turnOn(deps)).toEqual(ON);
    expect(log).not.toContain("request");
    expect(state.live).toBe(1);
    expect(state.schedules).toHaveLength(1);
  });

  it("권한이 없으면 그때 묻고, 허용하면 건다", async () => {
    const { deps, log, state } = fakeNotify({ granted: false, grantsOnRequest: true });
    expect(await turnOn(deps)).toEqual(ON);
    expect(log.indexOf("request")).toBeGreaterThanOrEqual(0);
    expect(log.indexOf("request")).toBeLessThan(log.indexOf("schedule"));
    expect(state.live).toBe(1);
  });

  it("권한을 거절하면 blocked 이고 걸지 않는다 (뜻: 거절 뒤에도 걸면 잡힘)", async () => {
    const { deps, log, state } = fakeNotify({ granted: false, grantsOnRequest: false });
    expect(await turnOn(deps)).toEqual(BLOCKED);
    expect(log).not.toContain("schedule");
    expect(state.live).toBe(0);
  });

  it("있던 예약을 지우고 하나만 만든다 (뜻: 지우기를 빼면 둘이 됨)", async () => {
    const { deps, log, state } = fakeNotify({ granted: true, scheduled: true });
    expect(await turnOn(deps)).toEqual(ON);
    expect(log.indexOf("cancel")).toBeGreaterThanOrEqual(0);
    expect(log.indexOf("cancel")).toBeLessThan(log.indexOf("schedule"));
    expect(state.live).toBe(1);
  });

  it("여러 번 눌러도 예약은 하나다", async () => {
    const { deps, state } = fakeNotify({ granted: true });
    await turnOn(deps);
    await turnOn(deps);
    await turnOn(deps);
    expect(state.live).toBe(1);
  });

  it("예약이 던지면 failed 이고, 다시 누르면 다시 시도해 on 이 된다 (뜻: 던진 예약을 성공으로 치면 잡힘)", async () => {
    const { deps, log, state } = fakeNotify({ granted: true, fail: { schedule: 1 } });
    expect(await turnOn(deps)).toEqual(FAILED);
    expect(state.live).toBe(0);
    expect(await turnOn(deps)).toEqual(ON);
    expect(log.filter((x) => x === "schedule")).toHaveLength(2);
    expect(state.live).toBe(1);
  });

  it("예약이 오류 없이 끝나도 목록에 없으면 failed (뜻: 실제 목록 대신 성공을 믿으면 잡힘)", async () => {
    const { deps, log } = fakeNotify({ granted: true, scheduleLeavesNothing: true });
    expect(await turnOn(deps)).toEqual(FAILED);
    expect(log.at(-1)).toBe("isScheduled");
  });

  it.each(["permissionGranted", "requestPermission", "isScheduled", "cancel"] as const)("%s 가 던져도 failed 이고 던지지 않는다", async (broken) => {
    const { deps } = fakeNotify({ granted: broken !== "requestPermission", scheduled: true, fail: { [broken]: true } });
    expect(await turnOn(deps)).toEqual(FAILED);
  });
});

describe("turnOff", () => {
  it("걸린 것을 지우고 offer", async () => {
    const { deps, state } = fakeNotify({ granted: true, scheduled: true });
    expect(await turnOff(deps)).toEqual(OFFER);
    expect(state.live).toBe(0);
  });

  it("권한을 묻지 않는다", async () => {
    const { deps, log } = fakeNotify({ granted: true, scheduled: true });
    await turnOff(deps);
    expect(log).not.toContain("request");
  });

  it("지우기가 던지면 실제로 남은 예약대로 on: 스위치가 켜진 채 남아 다시 끌 수 있다", async () => {
    const { deps, state } = fakeNotify({ granted: true, scheduled: true, fail: { cancel: true } });
    expect(await turnOff(deps)).toEqual(ON);
    expect(state.live).toBe(1);
  });

  it("지운 뒤 상태를 못 읽어도 on 으로 남아 다시 누를 수 있다(사라지지 않는다)", async () => {
    const { deps } = fakeNotify({ granted: true, scheduled: true, fail: { permissionGranted: true } });
    expect(await turnOff(deps)).toEqual(ON);
  });
});

describe("rereadView: 화면에 돌아오거나 앱이 앞으로 올 때 다시 읽기", () => {
  it("읽기가 실패하면 보던 것을 그대로 둔다", () => {
    for (const prev of [OFFER, ON, BLOCKED, FAILED, HIDDEN]) expect(rereadView(prev, null)).toEqual(prev);
  });

  it("처음 읽기가 실패해 숨겼어도 다시 읽기가 되면 보인다", () => {
    expect(rereadView(HIDDEN, { granted: false, scheduled: false })).toEqual(OFFER);
  });

  it("blocked 는 기기가 아직 막는 동안 그대로다", () => {
    expect(rereadView(BLOCKED, { granted: false, scheduled: false })).toEqual(BLOCKED);
  });

  it("설정에서 알림을 켜고 돌아오면 blocked → offer (뜻: blocked 를 붙잡아 두면 잡힘)", () => {
    expect(rereadView(BLOCKED, { granted: true, scheduled: false })).toEqual(OFFER);
  });

  it("failed 는 예약이 없는 동안 그대로, 예약이 보이면 on", () => {
    expect(rereadView(FAILED, { granted: true, scheduled: false })).toEqual(FAILED);
    expect(rereadView(FAILED, { granted: true, scheduled: true })).toEqual(ON);
  });

  it("on 인데 다른 곳에서 꺼졌으면 offer, 설정에서 알림을 끄고 예약이 남았으면 blocked", () => {
    expect(rereadView(ON, { granted: true, scheduled: false })).toEqual(OFFER);
    expect(rereadView(ON, { granted: false, scheduled: true })).toEqual(BLOCKED);
    expect(rereadView(OFFER, { granted: true, scheduled: true })).toEqual(ON);
  });
});

describe("reminderSwitch: 스위치의 값과 누를 수 있는지", () => {
  it("켜짐은 실제 예약이 있는 on 일 때만이다", () => {
    expect(reminderSwitch(ON, null)).toEqual({ value: true, enabled: true });
    expect(reminderSwitch(OFFER, null)).toEqual({ value: false, enabled: true });
  });

  it("failed 는 꺼진 채 누를 수 있어 다시 시도한다", () => {
    expect(reminderSwitch(FAILED, null)).toEqual({ value: false, enabled: true });
  });

  it("blocked 는 꺼진 채 누를 수 없다(기기 설정에서 켜야 한다)", () => {
    expect(reminderSwitch(BLOCKED, null)).toEqual({ value: false, enabled: false });
  });

  it("hidden 은 스위치가 없다", () => {
    expect(reminderSwitch(HIDDEN, null)).toBeNull();
  });

  it("누르는 중에는 누른 쪽 값을 보이고 누를 수 없다(뜻: 답을 기다리는 동안 스위치가 되돌아가면 잡힘)", () => {
    expect(reminderSwitch(OFFER, "on")).toEqual({ value: true, enabled: false });
    expect(reminderSwitch(FAILED, "on")).toEqual({ value: true, enabled: false });
    expect(reminderSwitch(ON, "off")).toEqual({ value: false, enabled: false });
  });
});

describe("글", () => {
  it("줄 이름 · 켠 뒤 · 끈 뒤 · 끄기 실패 글과, 웹과 같은 거절 글 · 실패 글", () => {
    expect(REMINDER_COPY).toEqual({
      label: "월요일마다 새 단어로 한 판 하자고 알려 줄게요",
      turnedOn: "알림을 켰어요",
      turnedOff: "알림을 껐어요",
      turnOffFailed: "지금은 알림을 끄지 못했어요. 잠시 뒤에 다시 눌러 주세요.",
      blocked: "기기 설정에서 알림이 꺼져 있어요. 설정에서 켜 주세요.",
      failed: "지금은 알림을 켜지 못했어요. 잠시 뒤에 다시 눌러 주세요.",
    });
  });

  it("줄 이름은 새 단어가 있을 때만 온다고 약속하지 않는다(알림은 매주 월요일에 온다)", () => {
    expect(REMINDER_COPY.label).toContain("월요일마다");
    expect(REMINDER_COPY.label).not.toMatch(/찾으면|생기면|올라오면/);
  });

  it("누른 뒤 화면 읽기 프로그램에 알리는 글", () => {
    expect(spokenAfter("on", ON)).toBe("알림을 켰어요");
    expect(spokenAfter("on", BLOCKED)).toBe("기기 설정에서 알림이 꺼져 있어요. 설정에서 켜 주세요.");
    expect(spokenAfter("on", FAILED)).toBe("지금은 알림을 켜지 못했어요. 잠시 뒤에 다시 눌러 주세요.");
    expect(spokenAfter("off", OFFER)).toBe("알림을 껐어요");
    // 끄려고 했는데 예약이 남아 스위치가 다시 켜지면, 말없이 되돌아가지 않게 알린다.
    expect(spokenAfter("off", ON)).toBe("지금은 알림을 끄지 못했어요. 잠시 뒤에 다시 눌러 주세요.");
  });

  it("알리는 글은 버튼을 말하지 않는다", () => {
    const views = [OFFER, ON, BLOCKED, FAILED, HIDDEN];
    for (const pressed of ["on", "off"] as const)
      for (const view of views) expect(spokenAfter(pressed, view) ?? "").not.toMatch(/버튼|월요일에 알려 줄까요|알림 끄기/);
  });
});
