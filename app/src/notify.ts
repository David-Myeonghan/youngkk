export const REMINDER_TITLE = "뭔말이야";
export const REMINDER_BODY = "이번 주 요즘 말 한 판 어때요?";

// weekday 는 일요일이 1이다(expo-notifications WeeklyTriggerInput). 월요일은 2. 시각은 기기 현지 시각이다.
export const REMINDER_TRIGGER = { type: "weekly", weekday: 2, hour: 9, minute: 0 } as const;

export type ReminderTrigger = typeof REMINDER_TRIGGER;
export interface ReminderContent {
  title: string;
  body: string;
}

/** 기기 안 예약 알림 호출(`nativeNotify.ts` 가 expo-notifications 에 잇는다). 서버 푸시 · 푸시 토큰은 없다. */
export interface NotifyDeps {
  permissionGranted(): Promise<boolean>;
  requestPermission(): Promise<boolean>;
  isScheduled(): Promise<boolean>;
  cancel(): Promise<void>;
  schedule(content: ReminderContent, trigger: ReminderTrigger): Promise<void>;
}

export interface NotifyState {
  granted: boolean;
  scheduled: boolean;
}

/** 지금의 알림 권한과 우리 예약이 걸려 있는지. 권한을 묻지 않는다. 기기 호출이 던지면 그대로 던진다. */
export const readStatus = async (deps: NotifyDeps): Promise<NotifyState> => ({
  granted: await deps.permissionGranted(),
  scheduled: await deps.isScheduled(),
});

/** 걸려 있는 우리 예약을 지운다. 없으면 기기 cancel 을 부르지 않는다. */
export async function cancelWeekly(deps: NotifyDeps): Promise<void> {
  if (await deps.isScheduled()) await deps.cancel();
}

/** 있던 예약을 지운 뒤 월요일 9시 예약 하나를 건다. 권한은 묻지 않는다. 지우기가 던지면 새로 걸지 않는다. */
export async function scheduleWeekly(deps: NotifyDeps): Promise<void> {
  await cancelWeekly(deps);
  await deps.schedule({ title: REMINDER_TITLE, body: REMINDER_BODY }, REMINDER_TRIGGER);
}
