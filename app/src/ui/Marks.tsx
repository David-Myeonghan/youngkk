import { View } from "react-native";
import { RADIUS, usePalette } from "./tokens";

// 앱은 아이콘 글꼴 · 그림 파일을 싣지 않는다. 몇 안 되는 표시는 상자 몇 개로 그린다(Screen 의 닫기 · 뒤로와 같다).

/** 톱니바퀴: 막대 넷을 엇갈려 이를 만들고, 원판과 가운데 구멍(배경색)을 올린다. */
export function GearMark({ color, hole }: { color: string; hole: string }) {
  const tooth = { position: "absolute" as const, width: 22, height: 6, borderRadius: 1.5, backgroundColor: color };
  return (
    <View style={{ width: 24, height: 24, alignItems: "center", justifyContent: "center" }}>
      {["0deg", "45deg", "90deg", "135deg"].map((rotate) => (
        <View key={rotate} style={[tooth, { transform: [{ rotate }] }]} />
      ))}
      <View style={{ position: "absolute", width: 16, height: 16, borderRadius: 8, backgroundColor: color }} />
      <View style={{ position: "absolute", width: 7, height: 7, borderRadius: 3.5, backgroundColor: hole }} />
    </View>
  );
}

/** 퀴즈 탭: 앱의 말풍선 모양(왼쪽 아래 꼬리). 고른 탭은 채운다. */
export function BubbleMark({ color, filled }: { color: string; filled: boolean }) {
  return (
    <View
      style={{
        width: 24,
        height: 19,
        borderWidth: 2.5,
        borderColor: color,
        borderRadius: 8,
        borderBottomLeftRadius: 2,
        backgroundColor: filled ? color : "transparent",
      }}
    />
  );
}

/** 단어장 탭: 줄 셋. 고른 탭은 줄을 굵게 한다. */
export function ListMark({ color, filled }: { color: string; filled: boolean }) {
  const line = { height: filled ? 3.5 : 2.5, borderRadius: RADIUS.pill, backgroundColor: color };
  return (
    <View style={{ width: 22, height: 19, justifyContent: "space-between", paddingVertical: 1 }}>
      <View style={line} />
      <View style={[line, { width: 16 }]} />
      <View style={line} />
    </View>
  );
}

/** 선으로 그린 표시(맞음 · 틀림 · 꺾쇠)의 크기와 굵기. size 는 바깥 칸(정사각형)의 한 변이다. */
interface StrokeMarkProps {
  color: string;
  size: number;
  weight: number;
}

/** 맞음 표시: 오른쪽 · 아래 두 변만 그린 상자를 45도 돌린다. 틀림 표시(CrossMark)와 같은 굵기로 둔다. */
export function CheckMark({ color, size, weight }: StrokeMarkProps) {
  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <View
        style={{
          width: size * 0.5,
          height: size * 0.95,
          marginTop: -size * 0.2,
          borderRightWidth: weight,
          borderBottomWidth: weight,
          borderColor: color,
          transform: [{ rotate: "45deg" }],
        }}
      />
    </View>
  );
}

/** 틀림 · 닫기 표시: 두 막대를 엇갈려 그린다. */
export function CrossMark({ color, size, weight }: StrokeMarkProps) {
  const bar = { position: "absolute" as const, width: size, height: weight, borderRadius: weight / 2, backgroundColor: color };
  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <View style={[bar, { transform: [{ rotate: "45deg" }] }]} />
      <View style={[bar, { transform: [{ rotate: "-45deg" }] }]} />
    </View>
  );
}

/** 꺾쇠: 두 막대의 한쪽 끝을 맞대어 그린다. left 는 뒤로, right 는 「열기」(설정 · 출처 줄의 끝). */
export function ChevronMark({ color, direction, size, weight }: StrokeMarkProps & { direction: "left" | "right" }) {
  const k = size / 20;
  const bar = { position: "absolute" as const, left: 3 * k, width: 13 * k, height: weight, borderRadius: weight / 2, backgroundColor: color };
  return (
    <View style={{ width: size, height: size, justifyContent: "center", transform: [{ scaleX: direction === "left" ? 1 : -1 }] }}>
      <View style={[bar, { top: size / 2 - 3.75 * k - weight / 2, transform: [{ rotate: "-45deg" }] }]} />
      <View style={[bar, { top: size / 2 + 3.75 * k - weight / 2, transform: [{ rotate: "45deg" }] }]} />
    </View>
  );
}

/** 줄 끝의 「열기」 꺾쇠(설정의 처리방침 줄 · 단어의 출처 줄). 화면 읽기에는 숨긴다(줄의 이름과 역할이 이미 읽힌다). */
export function OpenChevron() {
  const palette = usePalette();
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <ChevronMark color={palette.muted} direction="right" size={14} weight={2} />
    </View>
  );
}
