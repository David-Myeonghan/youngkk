import { View } from "react-native";
import { match } from "ts-pattern";
import { Button } from "../ui/Button";
import { Text } from "../ui/Text";
import { SPACE, usePalette } from "../ui/tokens";
import { REMINDER_COPY } from "./model";
import type { Reminder } from "./useReminder";

/**
 * 월요일 알림 줄. 결과 화면과 설정이 같은 것을 쓴다. hidden 이면 아무것도 그리지 않는다(부르는 쪽이 줄째 뺀다).
 * testID 는 `${id}-reminder-*`. 누른 뒤의 글은 useReminder 가 화면 읽기 프로그램에 알린다.
 * canTurnOff 가 거짓이면(결과 화면) 켜진 뒤에는 안내 한 줄만 보이고 「알림 끄기」는 없다. 끄기는 설정에서 한다.
 */
export function ReminderControl({ id, reminder, canTurnOff = true }: { id: string; reminder: Reminder; canTurnOff?: boolean }) {
  const palette = usePalette();
  const { view, busy } = reminder;
  const offer = <Button testID={`${id}-reminder-on`} kind="secondary" label={REMINDER_COPY.offer} onPress={reminder.turnOn} disabled={busy} />;
  const note = (testID: string, text: string, color: string) => (
    <Text testID={`${id}-reminder-${testID}`} style={{ color, textAlign: "center" }}>
      {text}
    </Text>
  );
  return match(view)
    .with({ kind: "hidden" }, () => null)
    .with({ kind: "offer" }, () => offer)
    .with({ kind: "on" }, () => (
      <View style={{ gap: SPACE.sm }}>
        {note("status", REMINDER_COPY.on, palette.text)}
        {canTurnOff && <Button testID={`${id}-reminder-off`} kind="secondary" label={REMINDER_COPY.turnOff} onPress={reminder.turnOff} disabled={busy} />}
      </View>
    ))
    .with({ kind: "blocked" }, () => note("blocked", REMINDER_COPY.blocked, palette.muted))
    .with({ kind: "failed" }, () => (
      <View style={{ gap: SPACE.sm }}>
        {note("failed", REMINDER_COPY.failed, palette.muted)}
        {offer}
      </View>
    ))
    .exhaustive();
}
