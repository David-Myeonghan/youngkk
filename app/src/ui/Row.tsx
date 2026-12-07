import type { ReactNode } from "react";
import { View } from "react-native";
import { SPACE, TAP } from "./tokens";

/**
 * 설정 카드의 한 줄: 이름과 값(글 · 스위치 · 화살표)을 가로로 놓는다. 설정 화면과 월요일 알림 줄이 함께 쓴다.
 * 큰 글자에서는 이름과 값이 두 줄로 나뉜다(flexWrap). 줄이 하나든 둘이든 위아래 가운데에 둔다.
 */
export function Row({ children }: { children: ReactNode }) {
  return (
    <View style={{ minHeight: TAP.choice, flexDirection: "row", alignItems: "center", alignContent: "center", flexWrap: "wrap", columnGap: SPACE.md, paddingHorizontal: SPACE.md }}>
      {children}
    </View>
  );
}
