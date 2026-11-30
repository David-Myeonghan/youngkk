import { match, P } from "ts-pattern";
import { readStatus, scheduleWeekly, cancelWeekly, type NotifyDeps, type NotifyState } from "../notify";

/**
 * 월요일 알림 줄이 보일 모양.
 * offer: 「월요일에 알려 줄까요?」 버튼. on: 「월요일에 알려 줄게요」와 「알림 끄기」. blocked: 기기 설정 안내 한 줄.
 * failed: 실패 한 줄과 다시 누를 「월요일에 알려 줄까요?」. hidden: 처음 상태를 못 읽어 줄을 그리지 않는다.
 */
export type ReminderView = { kind: "offer" } | { kind: "on" } | { kind: "blocked" } | { kind: "failed" } | { kind: "hidden" };

// 웹(web/src/app/ReminderControl.tsx)과 같은 글. failed 만 앱에 새로 있다.
export const REMINDER_COPY = {
  offer: "월요일에 알려 줄까요?",
  on: "월요일에 알려 줄게요",
  turnOff: "알림 끄기",
  turnedOff: "알림을 껐어요",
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
 * 「월요일에 알려 줄까요?」를 눌렀을 때. 권한이 없을 때만 그 자리에서 묻는다(권한 창은 누를 때만 뜬다).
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

/** 「알림 끄기」를 눌렀을 때. 지운 뒤 실제 상태를 알린다. 지우기나 읽기가 실패해 예약이 남았을 수 있으면 on 으로 둬 다시 누를 수 있게 한다. */
export async function turnOff(deps: NotifyDeps): Promise<ReminderView> {
  try {
    await cancelWeekly(deps);
  } catch {
    // 지우지 못했다. 아래 읽기가 남은 예약을 알린다.
  }
  const state = await readState(deps);
  return state === null ? ON : reminderView(state, false);
}

/** 누른 뒤 화면 읽기 프로그램에 알릴 글. 바뀐 것이 없으면 null. */
export function spokenAfter(pressed: "on" | "off", next: ReminderView): string | null {
  return match([pressed, next.kind] as const)
    .with(["on", "on"], () => REMINDER_COPY.on)
    .with(["on", "blocked"], () => REMINDER_COPY.blocked)
    .with(["on", "failed"], () => REMINDER_COPY.failed)
    .with(["off", "offer"], () => REMINDER_COPY.turnedOff)
    .with([P._, P._], () => null)
    .exhaustive();
}
