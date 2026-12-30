import { BottomTabBarHeightContext } from "@react-navigation/bottom-tabs";
import { useContext, useRef, useState, type ReactElement, type ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent, type StyleProp, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { match } from "ts-pattern";
import { ChevronMark, CrossMark } from "./Marks";
import { coveredBelow } from "./scrollEdge";
import { Text } from "./Text";
import { FONT, SPACE, TAP, usePalette } from "./tokens";

/**
 * 위쪽 막대. round 는 판을 푸는 화면(왼쪽 닫기 · 가운데 「4 / 10」), back 은 쌓기에서 연 화면(왼쪽 뒤로 · 가운데 제목).
 */
export type TopBar =
  | {
      kind: "round";
      /** 가운데 글(예: 「4 / 10」). */
      title: string;
      /** 화면 읽기용 가운데 글(예: 「10문제 중 4번째」). */
      titleLabel: string;
      onClose: () => void;
    }
  | { kind: "back"; title: string | null; onBack: () => void };

/**
 * 화면의 몸통. 보통은 children 을 스크롤되는 내용으로 감싼다. 줄이 많은 목록은 list 로 스스로 스크롤되는 목록(FlatList)을
 * 돌려준다 — 목록을 ScrollView 안에 넣으면 줄을 다 한꺼번에 그린다. 어느 쪽이든 여백(안전 영역 · 좌우 · 위아래)은 이 틀이 정한다.
 */
export type ScreenBody =
  | { children: ReactNode; list?: never }
  | { list: (contentContainerStyle: StyleProp<ViewStyle>, edge: ScrollEdgeProps) => ReactElement; children?: never };

/** 스크롤되는 몸통(ScrollView · FlatList)에 그대로 펼쳐 넣는 것. 아래 버튼 자리의 선(내용이 그 밑으로 깔릴 때만)을 이 값으로 정한다. */
export interface ScrollEdgeProps {
  onLayout: (event: LayoutChangeEvent) => void;
  onContentSizeChange: (width: number, height: number) => void;
  onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  scrollEventThrottle: number;
}

/** 내용이 아래 버튼 자리 밑으로 이어지는지 잰다(scrollEdge.ts). 값이 바뀔 때만 다시 그린다. */
function useScrollEdge(): { covered: boolean; edge: ScrollEdgeProps } {
  const size = useRef({ content: 0, offset: 0, viewport: 0 });
  const [covered, setCovered] = useState(false);
  const update = () => setCovered(coveredBelow(size.current.content, size.current.offset, size.current.viewport));
  return {
    covered,
    edge: {
      onLayout: (event) => {
        size.current.viewport = event.nativeEvent.layout.height;
        update();
      },
      onContentSizeChange: (_width, height) => {
        size.current.content = height;
        update();
      },
      onScroll: (event) => {
        size.current.offset = event.nativeEvent.contentOffset.y;
        update();
      },
      scrollEventThrottle: 16,
    },
  };
}

/**
 * 화면 아래 자리. footer 는 버튼 자리로, 내용이 길어도 스크롤되지 않고 홈 표시줄(탭 안이면 탭 막대) 위에 남는다.
 * anchored 는 맨 아래 붙박이 자리(결과 화면의 광고)로, 좌우 여백 없이 홈 표시줄 바로 위에 놓이고 안이 비면 높이가 0 이다.
 * 둘을 함께 두지 않는다: 붙박이 자리가 나타나고 사라질 때 버튼이 그만큼 오르내리기 때문이다.
 */
type ScreenBottom = { footer?: ReactNode; anchored?: never } | { anchored: ReactNode; footer?: never };

export type ScreenProps = ScreenBody &
  ScreenBottom & {
  /** 없으면 맨 위 여백을 크게 둔다. */
  topBar?: TopBar;
  /** 위쪽 막대가 없는 화면의 오른쪽 위 자리(홈의 설정 버튼). */
  corner?: ReactNode;
};

/** 위쪽 막대의 둥근 48pt 버튼(닫기 · 뒤로 · 홈의 설정). */
export function BarButton(props: { testID: string; label: string; hint?: string; onPress: () => void; children: ReactNode }) {
  const palette = usePalette();
  return (
    <Pressable
      testID={props.testID}
      accessibilityRole="button"
      accessibilityLabel={props.label}
      accessibilityHint={props.hint}
      hitSlop={4}
      onPress={props.onPress}
      style={({ pressed }) => ({ width: TAP.min, height: TAP.min, alignItems: "center", justifyContent: "center", borderRadius: TAP.min / 2, backgroundColor: pressed ? palette.sunken : "transparent" })}
    >
      {props.children}
    </Pressable>
  );
}

/**
 * 모든 화면의 틀: 배경색, 안전 영역(노치 · 홈 표시줄 · 가로 여백), 스크롤되는 내용, 아래 버튼 자리.
 * 내용은 flexGrow 로 화면을 채워서, 안에서 flex:1 인 빈칸이 보기 · 버튼을 아래로 민다.
 * 탭 안의 화면은 탭 막대가 홈 표시줄 자리를 이미 차지하므로 아래 안전 영역을 더하지 않는다.
 */
export function Screen(props: ScreenProps) {
  const { footer, anchored, topBar, corner } = props;
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const inTabs = useContext(BottomTabBarHeightContext) !== undefined;
  const { covered, edge } = useScrollEdge();
  const bottom = inTabs ? 0 : insets.bottom;
  const side = { paddingLeft: insets.left + SPACE.lg, paddingRight: insets.right + SPACE.lg };
  const contentContainerStyle: StyleProp<ViewStyle> = [
    {
      flexGrow: 1,
      paddingTop: topBar === undefined && corner === undefined ? SPACE.xxl : SPACE.md,
      // 아래 자리가 홈 표시줄 여백을 맡으면 내용은 제 여백만 둔다.
      paddingBottom: footer === undefined && anchored === undefined ? bottom + SPACE.lg : SPACE.lg,
    },
    side,
  ];
  const barRow = [{ minHeight: TAP.min, flexDirection: "row" as const, alignItems: "center" as const }, { paddingLeft: insets.left + SPACE.sm, paddingRight: insets.right + SPACE.sm }];
  return (
    <View style={{ flex: 1, backgroundColor: palette.background, paddingTop: insets.top }}>
      {topBar !== undefined && (
        <View style={barRow}>
          {match(topBar)
            .with({ kind: "round" }, ({ onClose }) => (
              <BarButton testID="round-close" label="닫기" hint="홈으로 가요. 푼 데까지는 저장돼 있어요." onPress={onClose}>
                <CrossMark color={palette.text} size={20} weight={2.5} />
              </BarButton>
            ))
            .with({ kind: "back" }, ({ onBack }) => (
              <BarButton testID="screen-back" label="뒤로" onPress={onBack}>
                <ChevronMark color={palette.text} direction="left" size={20} weight={2.5} />
              </BarButton>
            ))
            .exhaustive()}
          {match(topBar)
            .with({ kind: "round" }, ({ title, titleLabel }) => (
              <View style={{ flex: 1, alignItems: "center" }} accessible accessibilityLabel={titleLabel}>
                <Text style={{ fontSize: FONT.md, fontWeight: "700", fontVariant: ["tabular-nums"] }}>{title}</Text>
              </View>
            ))
            .with({ kind: "back" }, ({ title }) => (
              <View style={{ flex: 1, alignItems: "center" }}>
                {title !== null && (
                  <Text testID="screen-title" accessibilityRole="header" numberOfLines={1} style={{ fontSize: FONT.md, fontWeight: "700" }}>
                    {title}
                  </Text>
                )}
              </View>
            ))
            .exhaustive()}
          {/* 가운데 글이 정확히 가운데 오도록 왼쪽 버튼과 같은 폭을 비워 둔다 */}
          <View style={{ width: TAP.min }} />
        </View>
      )}
      {topBar === undefined && corner !== undefined && <View style={[barRow, { justifyContent: "flex-end" }]}>{corner}</View>}
      {props.list !== undefined ? (
        props.list(contentContainerStyle, edge)
      ) : (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={contentContainerStyle} {...edge}>
          {props.children}
        </ScrollView>
      )}
      {footer !== undefined && (
        // 내용이 버튼 자리 밑으로 이어질 때만 위에 가는 선을 긋는다. 선이 없으면 줄이 버튼 위에서 뚝 잘려 보인다.
        <View
          style={[
            {
              gap: SPACE.sm,
              paddingTop: SPACE.md,
              paddingBottom: bottom + SPACE.lg,
              backgroundColor: palette.background,
              borderTopWidth: StyleSheet.hairlineWidth,
              borderTopColor: covered ? palette.line : "transparent",
            },
            side,
          ]}
        >
          {footer}
        </View>
      )}
      {anchored !== undefined && (
        <View style={{ alignItems: "center", paddingBottom: bottom, paddingLeft: insets.left, paddingRight: insets.right, backgroundColor: palette.background }}>{anchored}</View>
      )}
    </View>
  );
}
