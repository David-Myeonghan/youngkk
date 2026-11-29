import { Pressable } from "react-native";
import { Text } from "./Text";
import { FONT, RADIUS, SPACE, TAP, usePalette } from "./tokens";

export interface ButtonProps {
  label: string;
  onPress: () => void;
  kind?: "primary" | "secondary";
  disabled?: boolean;
  testID?: string;
  accessibilityHint?: string;
}

/** 웹의 button.primary · button.secondary 와 같은 모양. 누르는 곳은 56pt 이상. */
export function Button({ label, onPress, kind = "primary", disabled = false, testID, accessibilityHint }: ButtonProps) {
  const palette = usePalette();
  const primary = kind === "primary";
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: TAP.choice,
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: SPACE.sm,
        paddingHorizontal: SPACE.lg,
        borderRadius: RADIUS.md,
        borderWidth: 2,
        borderColor: primary ? palette.accent : palette.line,
        backgroundColor: primary ? palette.accent : pressed ? palette.sunken : "transparent",
        opacity: disabled ? 0.6 : 1,
        transform: [{ scale: pressed && !disabled ? 0.98 : 1 }],
      })}
    >
      <Text style={{ fontSize: FONT.lg, fontWeight: "700", textAlign: "center", color: primary ? palette.onAccent : palette.text }}>{label}</Text>
    </Pressable>
  );
}
