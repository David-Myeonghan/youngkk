import { Switch, View } from "react-native";
import { match } from "ts-pattern";
import { Text } from "../ui/Text";
import { SPACE, TAP, usePalette } from "../ui/tokens";
import { REMINDER_COPY, reminderSwitch } from "./model";
import type { Reminder } from "./useReminder";

/**
 * 월요일 알림 줄. 결과 화면과 설정이 같은 것을 쓴다. 이름 한 줄과 스위치(설정의 「사용 기록 보내기」 줄과 같은 모양)이고,
 * blocked · failed 면 그 아래에 안내 한 줄이 붙는다. hidden 이면 아무것도 그리지 않는다(부르는 쪽이 줄째 뺀다).
 * 켜면 turnOn(권한은 이때만 묻는다), 끄면 turnOff. 스위치의 값은 실제 예약 목록에서 정한 모양을 따른다(reminderSwitch).
 * blocked 의 스위치는 숨기지 않고 꺼진 채 못 누르게 둔다. 화면 읽기 프로그램이 「이름, 꺼짐, 흐리게 표시됨」을 읽고 이어서
 * 기기 설정 안내를 읽어, 무엇이 왜 꺼져 있는지 한 줄로 이어진다(스위치를 숨기면 안내 글만 남아 무엇의 이야기인지 없다).
 * testID 는 `${id}-reminder-switch` · `${id}-reminder-blocked` · `${id}-reminder-failed`. 누른 뒤의 글은 useReminder 가 화면 읽기 프로그램에 알린다.
 */
export function ReminderControl({ id, reminder }: { id: string; reminder: Reminder }) {
  const palette = usePalette();
  const { view } = reminder;
  const toggle = reminderSwitch(view, reminder.pending);
  if (toggle === null) return null;
  const note = (testID: string, text: string) => (
    <Text testID={`${id}-reminder-${testID}`} style={{ color: palette.muted, paddingBottom: SPACE.md }}>
      {text}
    </Text>
  );
  return (
    <View style={{ paddingHorizontal: SPACE.md }}>
      {/* 설정의 Row 와 같은 줄: 큰 글자에서는 이름과 스위치가 두 줄로 나뉜다(flexWrap). 줄이 하나든 둘이든 위아래 가운데에 둔다. */}
      <View style={{ minHeight: TAP.choice, flexDirection: "row", alignItems: "center", alignContent: "center", flexWrap: "wrap", columnGap: SPACE.md }}>
        <Text style={{ flex: 1, fontWeight: "600", paddingVertical: SPACE.sm }}>{REMINDER_COPY.label}</Text>
        {/* 감싼 칸을 가운데에 둔다. 스위치만 두면 이름이 두 줄일 때 스위치가 줄 맨 위에 그려진다(iOS). */}
        <View style={{ alignSelf: "center" }}>
          <Switch
            testID={`${id}-reminder-switch`}
            accessibilityLabel={REMINDER_COPY.label}
            // iOS 의 Switch 는 disabled 를 접근성 상태로 넘기지 않는다. 화면 읽기 프로그램이 「흐리게 표시됨」을 읽게 직접 준다.
            accessibilityState={{ disabled: !toggle.enabled }}
            value={toggle.value}
            disabled={!toggle.enabled}
            onValueChange={(on) => (on ? reminder.turnOn() : reminder.turnOff())}
            trackColor={{ true: palette.accent }}
          />
        </View>
      </View>
      {match(view)
        .with({ kind: "blocked" }, () => note("blocked", REMINDER_COPY.blocked))
        .with({ kind: "failed" }, () => note("failed", REMINDER_COPY.failed))
        .with({ kind: "offer" }, { kind: "on" }, { kind: "hidden" }, () => null)
        .exhaustive()}
    </View>
  );
}
