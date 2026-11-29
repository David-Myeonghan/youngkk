import { Pressable, View } from "react-native";
import { Text } from "./Text";
import { FONT, RADIUS, SPACE, TAP, usePalette } from "./tokens";

export interface SegmentedControlProps<Key extends string> {
  options: readonly { key: Key; label: string }[];
  value: Key;
  onChange: (key: Key) => void;
  /** 칸마다 `${testIDPrefix}-${key}`. */
  testIDPrefix: string;
}

/** 한 줄 거르기(단어장의 전체 · 틀린 것 · 즐겨찾기). 화면 읽기에는 탭 목록으로 읽히고 고른 칸은 「선택됨」이다. */
export function SegmentedControl<Key extends string>({ options, value, onChange, testIDPrefix }: SegmentedControlProps<Key>) {
  const palette = usePalette();
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: "row", padding: SPACE.xs, gap: SPACE.xs, borderRadius: RADIUS.md, backgroundColor: palette.sunken }}>
      {options.map(({ key, label }) => {
        const selected = key === value;
        return (
          <Pressable
            key={key}
            testID={`${testIDPrefix}-${key}`}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected }}
            onPress={() => onChange(key)}
            style={{
              flex: 1,
              minHeight: TAP.min,
              alignItems: "center",
              justifyContent: "center",
              paddingHorizontal: SPACE.xs,
              borderRadius: RADIUS.md - SPACE.xs,
              backgroundColor: selected ? palette.surface : "transparent",
              borderWidth: 1,
              borderColor: selected ? palette.line : "transparent",
            }}
          >
            <Text style={{ fontSize: FONT.sm, fontWeight: selected ? "800" : "600", color: selected ? palette.text : palette.muted, textAlign: "center" }}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
