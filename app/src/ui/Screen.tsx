import type { ReactNode } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "./Text";
import { FONT, SPACE, TAP, usePalette } from "./tokens";

export interface TopBar {
  /** 가운데 글(예: 「4 / 10」). */
  title: string;
  /** 화면 읽기용 가운데 글(예: 「10문제 중 4번째」). */
  titleLabel: string;
  onClose: () => void;
}

export interface ScreenProps {
  children: ReactNode;
  /** 화면 아래에 붙는 버튼 자리. 내용이 길어도 스크롤되지 않고 홈 표시줄 위에 남는다. */
  footer?: ReactNode;
  /** 판을 푸는 화면의 위쪽 막대(왼쪽 닫기 · 가운데 위치). 없으면 맨 위 여백을 크게 둔다(웹의 rootPage). */
  topBar?: TopBar;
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

/**
 * 모든 화면의 틀: 배경색, 안전 영역(노치 · 홈 표시줄 · 가로 여백), 스크롤되는 내용, 아래 버튼 자리.
 * 내용은 flexGrow 로 화면을 채워서, 안에서 flex:1 인 빈칸이 보기 · 버튼을 아래로 민다.
 */
export function Screen({ children, footer, topBar }: ScreenProps) {
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const side = { paddingLeft: insets.left + SPACE.lg, paddingRight: insets.right + SPACE.lg };
  return (
    <View style={{ flex: 1, backgroundColor: palette.background, paddingTop: insets.top }}>
      {topBar !== undefined && (
        <View style={[{ minHeight: TAP.min, flexDirection: "row", alignItems: "center" }, { paddingLeft: insets.left + SPACE.sm, paddingRight: insets.right + SPACE.sm }]}>
          <Pressable
            testID="round-close"
            accessibilityRole="button"
            accessibilityLabel="닫기"
            accessibilityHint="홈으로 가요. 푼 데까지는 저장돼 있어요."
            hitSlop={4}
            onPress={topBar.onClose}
            style={({ pressed }) => ({ width: TAP.min, height: TAP.min, alignItems: "center", justifyContent: "center", borderRadius: TAP.min / 2, backgroundColor: pressed ? palette.sunken : "transparent" })}
          >
            <CloseMark color={palette.text} />
          </Pressable>
          <View style={{ flex: 1, alignItems: "center" }} accessible accessibilityLabel={topBar.titleLabel}>
            <Text style={{ fontSize: FONT.md, fontWeight: "700", fontVariant: ["tabular-nums"] }}>{topBar.title}</Text>
          </View>
          {/* 가운데 글이 정확히 가운데 오도록 닫기와 같은 폭을 비워 둔다 */}
          <View style={{ width: TAP.min }} />
        </View>
      )}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[
          { flexGrow: 1, paddingTop: topBar === undefined ? SPACE.xxl : SPACE.md, paddingBottom: footer === undefined ? insets.bottom + SPACE.lg : SPACE.lg },
          side,
        ]}
      >
        {children}
      </ScrollView>
      {footer !== undefined && (
        <View style={[{ gap: SPACE.sm, paddingTop: SPACE.md, paddingBottom: insets.bottom + SPACE.lg, backgroundColor: palette.background }, side]}>{footer}</View>
      )}
    </View>
  );
}
