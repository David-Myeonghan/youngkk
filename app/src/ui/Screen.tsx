import { BottomTabBarHeightContext } from "@react-navigation/bottom-tabs";
import { useContext, type ReactNode } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { match } from "ts-pattern";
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

export interface ScreenProps {
  children: ReactNode;
  /** 화면 아래에 붙는 버튼 자리. 내용이 길어도 스크롤되지 않고 홈 표시줄(탭 안이면 탭 막대) 위에 남는다. */
  footer?: ReactNode;
  /** 없으면 맨 위 여백을 크게 둔다(웹의 rootPage). */
  topBar?: TopBar;
  /** 위쪽 막대가 없는 화면의 오른쪽 위 자리(홈의 설정 버튼). */
  corner?: ReactNode;
}

/** 닫기 표시. 그림 파일 없이 두 막대를 엇갈려 그린다. */
function CloseMark({ color }: { color: string }) {
  const bar = { position: "absolute" as const, width: 20, height: 2.5, borderRadius: 2, backgroundColor: color };
  return (
    <View style={{ width: 20, height: 20, alignItems: "center", justifyContent: "center" }}>
      <View style={[bar, { transform: [{ rotate: "45deg" }] }]} />
      <View style={[bar, { transform: [{ rotate: "-45deg" }] }]} />
    </View>
  );
}

/** 뒤로 표시(왼쪽을 가리키는 꺾쇠). 두 막대의 왼쪽 끝을 맞대어 그린다. */
function BackMark({ color }: { color: string }) {
  const bar = { position: "absolute" as const, left: 3, width: 13, height: 2.5, borderRadius: 2, backgroundColor: color };
  return (
    <View style={{ width: 20, height: 20, justifyContent: "center" }}>
      <View style={[bar, { top: 5, transform: [{ rotate: "-45deg" }] }]} />
      <View style={[bar, { top: 12.5, transform: [{ rotate: "45deg" }] }]} />
    </View>
  );
}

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
export function Screen({ children, footer, topBar, corner }: ScreenProps) {
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const inTabs = useContext(BottomTabBarHeightContext) !== undefined;
  const bottom = inTabs ? 0 : insets.bottom;
  const side = { paddingLeft: insets.left + SPACE.lg, paddingRight: insets.right + SPACE.lg };
  const barRow = [{ minHeight: TAP.min, flexDirection: "row" as const, alignItems: "center" as const }, { paddingLeft: insets.left + SPACE.sm, paddingRight: insets.right + SPACE.sm }];
  return (
    <View style={{ flex: 1, backgroundColor: palette.background, paddingTop: insets.top }}>
      {topBar !== undefined && (
        <View style={barRow}>
          {match(topBar)
            .with({ kind: "round" }, ({ onClose }) => (
              <BarButton testID="round-close" label="닫기" hint="홈으로 가요. 푼 데까지는 저장돼 있어요." onPress={onClose}>
                <CloseMark color={palette.text} />
              </BarButton>
            ))
            .with({ kind: "back" }, ({ onBack }) => (
              <BarButton testID="screen-back" label="뒤로" onPress={onBack}>
                <BackMark color={palette.text} />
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
                  <Text accessibilityRole="header" numberOfLines={1} style={{ fontSize: FONT.md, fontWeight: "700" }}>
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
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[
          {
            flexGrow: 1,
            paddingTop: topBar === undefined && corner === undefined ? SPACE.xxl : SPACE.md,
            paddingBottom: footer === undefined ? bottom + SPACE.lg : SPACE.lg,
          },
          side,
        ]}
      >
        {children}
      </ScrollView>
      {footer !== undefined && (
        <View style={[{ gap: SPACE.sm, paddingTop: SPACE.md, paddingBottom: bottom + SPACE.lg, backgroundColor: palette.background }, side]}>{footer}</View>
      )}
    </View>
  );
}
