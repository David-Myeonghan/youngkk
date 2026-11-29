import { View } from "react-native";
import { RADIUS } from "./tokens";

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
