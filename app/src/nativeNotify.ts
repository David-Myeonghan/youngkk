import { Platform } from "react-native";
import type { NotifyDeps } from "./notify";

// 아이디 둘은 이미 걸린 예약 · 만든 채널을 찾는 열쇠라서 글이 바뀌어도 그대로 둔다. 채널 이름은 안드로이드 알림 설정에 보인다.
const REMINDER_ID = "yk-weekly-new-words";
const CHANNEL_ID = "weekly-new-words";
const CHANNEL_NAME = "월요일 알림";

const load = () => import("expo-notifications");

async function ensureChannel(): Promise<void> {
  if (Platform.OS !== "android") return;
  const Notifications = await load();
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: CHANNEL_NAME,
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

type Notifications = Awaited<ReturnType<typeof load>>;

const allowed = (Notifications: Notifications, settings: Awaited<ReturnType<Notifications["getPermissionsAsync"]>>): boolean =>
  settings.granted || settings.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;

/** 월요일 알림의 기기 호출. 결과 화면 · 설정의 알림 줄(reminder/useReminder)이 부른다. 모듈은 처음 부를 때 불러온다. */
export const nativeNotify: NotifyDeps = {
  async permissionGranted() {
    const Notifications = await load();
    return allowed(Notifications, await Notifications.getPermissionsAsync());
  },
  async requestPermission() {
    const Notifications = await load();
    await ensureChannel();
    return allowed(Notifications, await Notifications.requestPermissionsAsync());
  },
  async isScheduled() {
    const Notifications = await load();
    const all = await Notifications.getAllScheduledNotificationsAsync();
    return all.some((entry) => entry.identifier === REMINDER_ID);
  },
  async cancel() {
    const Notifications = await load();
    await Notifications.cancelScheduledNotificationAsync(REMINDER_ID);
  },
  async schedule(content, trigger) {
    // 예약이 실패하면(예: iOS 의 UNErrorDomain 2003) 그 오류를 기기 로그에 남기고 그대로 던진다. 화면은 실패 글을 보인다.
    try {
      const Notifications = await load();
      await ensureChannel();
      await Notifications.scheduleNotificationAsync({
        identifier: REMINDER_ID,
        content,
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
          weekday: trigger.weekday,
          hour: trigger.hour,
          minute: trigger.minute,
          channelId: CHANNEL_ID,
        },
      });
    } catch (error) {
      console.warn("[notify] 월요일 알림을 예약하지 못했어요", error);
      throw error;
    }
  },
};
