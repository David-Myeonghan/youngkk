import { View } from "react-native";
import { match } from "ts-pattern";
import { segments } from "../quiz/questionModel";
import { RADIUS, SPACE, usePalette } from "./tokens";

/** 판의 진행 막대. 위치는 위쪽 막대의 「n / N」이 읽어 주므로 화면 읽기에서는 숨긴다. */
export function Segments({ index, total }: { index: number; total: number }) {
  const palette = usePalette();
  return (
    <View style={{ flexDirection: "row", gap: SPACE.xs, marginBottom: SPACE.lg }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {segments(index, total).map((state, i) => (
        <View
          key={i}
          style={[
            { flex: 1, height: 6, borderRadius: RADIUS.pill },
            match(state)
              .with("done", () => ({ backgroundColor: palette.accent }))
              .with("current", () => ({ backgroundColor: palette.accent, opacity: 0.45 }))
              .with("todo", () => ({ backgroundColor: palette.line }))
              .exhaustive(),
          ]}
        />
      ))}
    </View>
  );
}
