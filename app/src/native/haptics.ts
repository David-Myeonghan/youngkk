import * as Haptics from "expo-haptics";
/** 진동의 종류: 맞힘 · 틀림. */
export type HapticKind = "success" | "error";

const FEEDBACK: Record<HapticKind, Haptics.NotificationFeedbackType> = {
  success: Haptics.NotificationFeedbackType.Success,
  error: Haptics.NotificationFeedbackType.Error,
};

/** 기기 진동. 웹이 브릿지로 부르는 것과 앱 화면이 부르는 것이 같다. */
export const haptic = (kind: HapticKind): Promise<void> => Haptics.notificationAsync(FEEDBACK[kind]);

/** 답을 고른 순간의 진동. 진동이 없는 기기 · 꺼 둔 설정에서 실패해도 푸는 흐름은 막지 않는다. */
export function answerHaptic(correct: boolean): void {
  haptic(correct ? "success" : "error").catch(() => undefined);
}
