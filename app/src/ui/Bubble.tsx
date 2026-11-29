import type { ReactNode } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import { match } from "ts-pattern";
import { RADIUS, SPACE, usePalette } from "./tokens";

export type BubbleKind = "said" | "brand" | "reply";

/**
 * 말풍선. 웹의 bubble(said · brand · reply)과 같은 모양이다: 꼬리 쪽 모서리만 작게 깎는다.
 * said · brand 는 왼쪽 아래, reply 는 오른쪽 아래가 꼬리이고 오른쪽으로 붙는다.
 */
export function Bubble({ kind, children, style }: { kind: BubbleKind; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const palette = usePalette();
  const look = match(kind)
    .with("said", () => ({ borderWidth: 3, borderColor: palette.text, backgroundColor: palette.surface, borderBottomLeftRadius: RADIUS.tail }))
    .with("brand", () => ({ borderWidth: 3, borderColor: palette.accent, backgroundColor: palette.accent, borderBottomLeftRadius: RADIUS.tail }))
    .with("reply", () => ({
      borderWidth: 2,
      borderColor: palette.line,
      backgroundColor: palette.surface,
      borderBottomRightRadius: RADIUS.tail,
      alignSelf: "flex-end" as const,
    }))
    .exhaustive();
  return (
    <View
      style={[
        { alignSelf: "flex-start", maxWidth: "100%", paddingVertical: SPACE.md, paddingHorizontal: SPACE.lg, borderRadius: RADIUS.lg },
        look,
        style,
      ]}
    >
      {children}
    </View>
  );
}
