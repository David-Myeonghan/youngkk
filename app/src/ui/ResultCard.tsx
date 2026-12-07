import type { Ref } from "react";
import { Text, View, type HostInstance, type TextProps } from "react-native";
import { CARD_LAYOUT, type ResultCardContent } from "../quiz/resultCard";
import { THEME } from "../theme";
import { faceMark } from "./faceMark";
import { RADIUS, SPACE } from "./tokens";

// 카드는 기기의 밝은 · 어두운 모양과 글자 크기를 따르지 않는다. 받는 사람의 화면에서 늘 같은 그림이어야 해서 아이콘과 같은 밝은 색(보라 바탕 · 흰 표식)으로 고정한다.
const INK = THEME.light.onAccent;
const MARK = faceMark(112);

/** 카드 안의 글. 기기 글자 크기를 따르지 않고 한글은 낱말 단위로 줄을 바꾼다. */
function CardText(props: TextProps) {
  return <Text allowFontScaling={false} lineBreakStrategyIOS="hangul-word" {...props} />;
}

/** 얼굴 표식 「ㅇㅁㅇ」을 상자 셋으로 그린다(아이콘과 같은 숫자, ui/faceMark.ts). */
function FaceMark({ color }: { color: string }) {
  return (
    <View style={{ width: MARK.width, height: MARK.height }}>
      {MARK.boxes.map((box, i) => (
        <View
          key={i}
          style={{
            position: "absolute",
            left: box.left,
            top: box.top,
            width: box.size,
            height: box.size,
            borderWidth: box.borderWidth,
            borderRadius: box.borderRadius,
            borderColor: color,
          }}
        />
      ))}
    </View>
  );
}

/**
 * 결과 공유 그림. 결과 화면 밖(화면 왼쪽 바깥)에 그려 두고 「공유하기」를 누르면 찍는다(native/share.ts 의 captureCard).
 * 앱 이름 · 표식 · 점수 · 등급 문구 · 사이트 이름만 싣는다.
 */
export function ResultCard({ card, ref }: { card: ResultCardContent; ref?: Ref<HostInstance> }) {
  return (
    <View
      ref={ref}
      collapsable={false}
      style={{
        width: CARD_LAYOUT.width,
        height: CARD_LAYOUT.height,
        padding: SPACE.xl - SPACE.sm,
        backgroundColor: THEME.light.accent,
        justifyContent: "space-between",
      }}
    >
      <View style={{ gap: SPACE.md }}>
        <FaceMark color={INK} />
        <CardText style={{ color: INK, fontSize: 22, fontWeight: "800" }}>뭔말이야</CardText>
      </View>
      <View style={{ gap: SPACE.md }}>
        <CardText style={{ color: INK, fontSize: 84, fontWeight: "900", letterSpacing: -2, fontVariant: ["tabular-nums"] }}>{card.score}</CardText>
        <View
          style={{
            alignSelf: "flex-start",
            maxWidth: "100%",
            paddingVertical: SPACE.md - 2,
            paddingHorizontal: SPACE.lg - 4,
            borderRadius: RADIUS.lg,
            borderBottomLeftRadius: RADIUS.tail,
            backgroundColor: THEME.light.surface,
          }}
        >
          <CardText numberOfLines={2} style={{ color: THEME.light.text, fontSize: 24, fontWeight: "800" }}>
            {card.copy}
          </CardText>
        </View>
      </View>
      <CardText style={{ color: INK, fontSize: 15, fontWeight: "600", opacity: 0.85 }}>{card.site}</CardText>
    </View>
  );
}
