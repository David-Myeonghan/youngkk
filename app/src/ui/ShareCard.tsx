import type { ReactNode, Ref } from "react";
import { Text, View, type HostInstance, type TextProps } from "react-native";
import { CARD_LAYOUT, type ResultCardContent, type WordCardContent } from "../quiz/shareCard";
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
 * 공유 그림의 틀: 보라 바탕, 위에 표식과 앱 이름, 가운데에 children, 맨 아래에 사이트 이름.
 * 화면 밖(화면 왼쪽 바깥)에 그려 두고 「공유하기」를 누르면 찍는다(native/share.ts 의 captureCard).
 */
function CardFrame({ site, ref, children }: { site: string; ref?: Ref<HostInstance>; children: ReactNode }) {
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
      {children}
      <CardText style={{ color: INK, fontSize: 15, fontWeight: "600", opacity: 0.85 }}>{site}</CardText>
    </View>
  );
}

/**
 * 공유 그림을 화면 왼쪽 바깥에 그려 둔다. 찍기만 하고 보이지도, 화면 읽기에 읽히지도, 눌리지도 않는다.
 * 화면의 맨 바깥 View(flex: 1) 바로 아래에 둔다. 스크롤 안에 두면 내용 칸을 기준으로 자리가 잡혀 화면 왼쪽에 그림이 보였다(2026-12-08 시뮬레이터).
 */
export function Offscreen({ children }: { children: ReactNode }) {
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ position: "absolute", top: 0, right: "100%" }}
    >
      {children}
    </View>
  );
}

/**
 * 흰 말풍선(꼬리는 왼쪽 아래). 결과 카드의 등급 문구와 단어 카드의 뜻이 쓴다.
 * shrink 이면 lines 줄에 다 들도록 글자를 0.7배까지 줄인다(단어 카드의 긴 뜻). 아니면 줄이지 않고 lines 줄에서 자른다(결과 카드).
 */
function CardBubble({ children, lines, fontSize, shrink = false }: { children: string; lines: number; fontSize: number; shrink?: boolean }) {
  return (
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
      <CardText numberOfLines={lines} adjustsFontSizeToFit={shrink} minimumFontScale={0.7} style={{ color: THEME.light.text, fontSize, fontWeight: "800" }}>
        {children}
      </CardText>
    </View>
  );
}

/** 결과 공유 그림. 앱 이름 · 표식 · 점수 · 등급 문구 · 사이트 이름만 싣는다. */
export function ResultCard({ card, ref }: { card: ResultCardContent; ref?: Ref<HostInstance> }) {
  return (
    <CardFrame ref={ref} site={card.site}>
      <View style={{ gap: SPACE.md }}>
        <CardText style={{ color: INK, fontSize: 84, fontWeight: "900", letterSpacing: -2, fontVariant: ["tabular-nums"] }}>{card.score}</CardText>
        <CardBubble lines={2} fontSize={24}>
          {card.copy}
        </CardBubble>
      </View>
    </CardFrame>
  );
}

/**
 * 단어 공유 그림. 단어(크게) · 뜻(흰 말풍선) · 첫 예문. 긴 단어와 긴 뜻은 정해진 줄 안에 들도록 글자를 줄인다(틀 크기는 그대로).
 */
export function WordCard({ card, ref }: { card: WordCardContent; ref?: Ref<HostInstance> }) {
  return (
    <CardFrame ref={ref} site={card.site}>
      <View style={{ gap: SPACE.md }}>
        <CardText numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={{ color: INK, fontSize: 64, fontWeight: "900", letterSpacing: -1.5 }}>
          {card.word}
        </CardText>
        <CardBubble lines={3} fontSize={22} shrink>
          {card.meaning}
        </CardBubble>
        {card.example !== null && (
          <CardText numberOfLines={2} style={{ color: INK, fontSize: 17, fontWeight: "600", opacity: 0.9 }}>
            {`“${card.example}”`}
          </CardText>
        )}
      </View>
    </CardFrame>
  );
}
