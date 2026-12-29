import { Pressable, View } from "react-native";
import { match } from "ts-pattern";
import type { ChoiceState } from "../quiz/questionModel";
import { CheckMark, CrossMark } from "./Marks";
import { Text } from "./Text";
import { FONT, RADIUS, SPACE, TAP, usePalette } from "./tokens";

export interface ChoiceButtonProps {
  text: string;
  label: string;
  state: ChoiceState;
  locked: boolean;
  onPress: () => void;
  testID: string;
}

/** 보기 하나. 고른 뒤에는 정답 · 내 답 표시를 색과 글 둘 다로 보인다(색만으로 구분하지 않는다). */
export function ChoiceButton({ text, label, state, locked, onPress, testID }: ChoiceButtonProps) {
  const palette = usePalette();
  const look = match(state)
    .with("idle", () => ({ border: palette.line, background: palette.surface, color: palette.text }))
    .with("correct", () => ({ border: palette.correct, background: palette.correctSoft, color: palette.text }))
    .with("picked-wrong", () => ({ border: palette.wrong, background: palette.wrongSoft, color: palette.text }))
    .with("muted", () => ({ border: palette.line, background: palette.surface, color: palette.muted }))
    .exhaustive();
  const mark = match(state)
    .with("correct", () => ({ text: "정답", color: palette.correct, icon: <CheckMark color={palette.correct} size={12} weight={2} /> }))
    .with("picked-wrong", () => ({ text: "내 답", color: palette.wrong, icon: <CrossMark color={palette.wrong} size={12} weight={2} /> }))
    .with("idle", "muted", () => null)
    .exhaustive();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: locked }}
      disabled={locked}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: TAP.choice,
        flexDirection: "row",
        alignItems: "center",
        gap: SPACE.md,
        paddingVertical: SPACE.sm,
        paddingHorizontal: SPACE.md,
        borderWidth: 2,
        borderRadius: RADIUS.md,
        borderColor: pressed && !locked ? palette.text : look.border,
        backgroundColor: look.background,
        transform: [{ scale: pressed && !locked ? 0.98 : 1 }],
      })}
    >
      <Text
        style={{ flex: 1, color: look.color, fontSize: FONT.md, fontWeight: "600" }}
      >
        {text}
      </Text>
      {mark !== null && (
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ flexDirection: "row", alignItems: "center", gap: SPACE.xs }}>
          {mark.icon}
          <Text style={{ color: mark.color, fontSize: FONT.sm, fontWeight: "800" }}>{mark.text}</Text>
        </View>
      )}
    </Pressable>
  );
}
