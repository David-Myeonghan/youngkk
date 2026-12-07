import { match, P } from "ts-pattern";
import { readStatus, scheduleWeekly, cancelWeekly, type NotifyDeps, type NotifyState } from "../notify";

/**
 * 월요일 알림 줄이 보일 모양. 줄은 이름 한 줄과 스위치다(reminderSwitch).
 * offer: 스위치 꺼짐. on: 스위치 켜짐(예약이 실제로 걸려 있다). blocked: 스위치 꺼짐 · 못 누름과 기기 설정 안내 한 줄.
 * failed: 스위치 꺼짐과 실패 한 줄. 스위치를 다시 켜면 다시 시도한다. hidden: 처음 상태를 못 읽어 줄을 그리지 않는다.
 */
export type ReminderView = { kind: "offer" } | { kind: "on" } | { kind: "blocked" } | { kind: "failed" } | { kind: "hidden" };

// turnedOff · blocked 는 웹(web/src/app/ReminderControl.tsx)과 같은 글이다. 웹은 버튼이고 앱은 스위치라 나머지는 앱에만 있다.
// label 은 새 단어가 있든 없든 매주 월요일에 오는 알림이라 「새 단어가 생기면」 같은 약속을 하지 않는다.
export const REMINDER_COPY = {
  label: "월요일마다 새 단어로 한 판 하자고 알려 줄게요",
  turnedOn: "알림을 켰어요",
  turnedOff: "알림을 껐어요",
  turnOffFailed: "지금은 알림을 끄지 못했어요. 잠시 뒤에 다시 눌러 주세요.",
  blocked: "기기 설정에서 알림이 꺼져 있어요. 설정에서 켜 주세요.",
  failed: "지금은 알림을 켜지 못했어요. 잠시 뒤에 다시 눌러 주세요.",
} as const;

const OFFER: ReminderView = { kind: "offer" };
const ON: ReminderView = { kind: "on" };
const BLOCKED: ReminderView = { kind: "blocked" };
const FAILED: ReminderView = { kind: "failed" };
export const HIDDEN: ReminderView = { kind: "hidden" };

/**
 * 읽은 상태(못 읽었으면 null)와 방금 누른 것이 실패했는지로 보일 모양을 정한다.
 * 아직 묻지 않은 기기도 granted:false 라서, 예약이 없으면 권한과 상관없이 offer 다. blocked 는 거절을 받은 뒤(turnOn)나,
 * 예약은 남았는데 기기에서 알림을 꺼 둔 경우다. 실패했어도 예약이 실제로 걸려 있으면 on 이다.
 */
export function reminderView(state: NotifyState | null, lastError: boolean): ReminderView {
  return match(state === null ? null : { ...state, lastError })
    .with(null, () => HIDDEN)
    .with({ granted: true, scheduled: true }, () => ON)
    .with({ lastError: true }, () => FAILED)
    .with({ scheduled: true }, () => BLOCKED)
    .with({ scheduled: false }, () => OFFER)
    .exhaustive();
}

/** 상태를 읽는다. 기기 호출이 던지면(네이티브 모듈이 없을 때도) null. 권한을 묻지 않는다. */
export async function readState(deps: NotifyDeps): Promise<NotifyState | null> {
  try {
    return await readStatus(deps);
  } catch {
    return null;
  }
}

/**
 * 화면에 돌아오거나 앱이 앞으로 올 때 다시 읽은 상태로 모양을 고친다.
 * 못 읽었으면 보던 것을 둔다. blocked 는 기기가 아직 막는 동안, failed 는 예약이 없는 동안 그 글을 둔다
 * (다시 읽기만으로는 거절 · 실패를 알 수 없다). 그 밖에는 읽은 상태를 따른다.
 */
export function rereadView(prev: ReminderView, state: NotifyState | null): ReminderView {
  if (state === null) return prev;
  return match(prev)
    .with({ kind: "blocked" }, (p) => (state.granted ? reminderView(state, false) : p))
    .with({ kind: "failed" }, (p) => (state.scheduled ? reminderView(state, false) : p))
    .with({ kind: P.union("offer", "on", "hidden") }, () => reminderView(state, false))
    .exhaustive();
}

/**
 * 스위치를 켰을 때. 권한이 없을 때만 그 자리에서 묻는다(권한 창은 누를 때만 뜬다).
 * 거절이면 blocked. 허용이면 있던 예약을 지우고 하나를 건 뒤, 실제 예약 목록에 있는지로 on · failed 를 정한다.
 * 기기 호출이 던지면 failed 이고 다시 누르면 처음부터 다시 한다.
 */
export async function turnOn(deps: NotifyDeps): Promise<ReminderView> {
  try {
    const granted = (await deps.permissionGranted()) || (await deps.requestPermission());
    if (!granted) return BLOCKED;
    await scheduleWeekly(deps);
    const scheduled = await deps.isScheduled();
    return reminderView({ granted, scheduled }, !scheduled);
  } catch {
    return FAILED;
  }
}

/** 스위치를 껐을 때. 지운 뒤 실제 상태를 알린다. 지우기나 읽기가 실패해 예약이 남았을 수 있으면 on 으로 둬 다시 끌 수 있게 한다. */
export async function turnOff(deps: NotifyDeps): Promise<ReminderView> {
  try {
    await cancelWeekly(deps);
  } catch {
    // 지우지 못했다. 아래 읽기가 남은 예약을 알린다.
  }
  const state = await readState(deps);
  return state === null ? ON : reminderView(state, false);
}

export type ReminderPress = "on" | "off";

/**
 * 스위치의 값과 누를 수 있는지. hidden 이면 스위치가 없다(null).
 * 켜짐은 실제 예약이 있는 on 일 때만이다. 누르는 중(pending)에는 누른 쪽 값을 보이고 못 누른다(답을 기다리는 동안 되돌아가 보이지 않게).
 * blocked 는 앱에서 켤 수 없어(기기 설정에서 켜야 한다) 꺼진 채 못 누른다. failed 는 다시 시도하게 누를 수 있다.
 */
export function reminderSwitch(view: ReminderView, pending: ReminderPress | null): { value: boolean; enabled: boolean } | null {
  const shown = match(view)
    .with({ kind: "hidden" }, () => null)
    .with({ kind: "on" }, () => ({ value: true, enabled: true }))
    .with({ kind: P.union("offer", "failed") }, () => ({ value: false, enabled: true }))
    .with({ kind: "blocked" }, () => ({ value: false, enabled: false }))
    .exhaustive();
  return shown === null || pending === null ? shown : { value: pending === "on", enabled: false };
}

/** 스위치를 누른 뒤 화면 읽기 프로그램에 알릴 글. 알릴 것이 없으면 null. */
export function spokenAfter(pressed: ReminderPress, next: ReminderView): string | null {
  return match([pressed, next.kind] as const)
    .with(["on", "on"], () => REMINDER_COPY.turnedOn)
    .with(["on", "blocked"], () => REMINDER_COPY.blocked)
    .with(["on", "failed"], () => REMINDER_COPY.failed)
    .with(["off", "offer"], () => REMINDER_COPY.turnedOff)
    // 끄려 했는데 예약이 남아 스위치가 다시 켜진다. 말없이 되돌아가지 않게 알린다.
    .with(["off", "on"], () => REMINDER_COPY.turnOffFailed)
    .with([P._, P._], () => null)
    .exhaustive();
}
