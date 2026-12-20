import { randomUUID } from "expo-crypto";
import { useState } from "react";
import { View } from "react-native";
import type { KeyValue } from "../../../quiz-state/progress";
import { installSeed, loadOverride, saveOverride, type FunnyOverride } from "../flags/funnyWrong";
import { loadFlags } from "../flags/remoteFlags";
import { SegmentedControl } from "../ui/SegmentedControl";
import { Text } from "../ui/Text";
import { FONT, RADIUS, SPACE, usePalette } from "../ui/tokens";
import { DEV_TOOLS_COPY, devToolsStatus, OVERRIDE_OPTIONS } from "./model";

/** 설정 맨 아래의 테스트 도구. 부르는 쪽이 devToolsOn 일 때만 그린다. 웃긴 오답을 자동 · 켬 · 끔으로 강제한다. */
export function DevToolsSection({ store }: { store: KeyValue }) {
  const palette = usePalette();
  const [override, setOverride] = useState<FunnyOverride>(() => loadOverride(store));
  const status = devToolsStatus(loadFlags(store), installSeed(store, randomUUID));
  const change = (next: FunnyOverride) => {
    saveOverride(store, next);
    setOverride(loadOverride(store));
  };
  return (
    <View testID="devtools" style={{ marginTop: SPACE.lg, gap: SPACE.sm, padding: SPACE.md, borderRadius: RADIUS.md, borderWidth: 1, borderColor: palette.line, backgroundColor: palette.surface }}>
      <Text accessibilityRole="header" style={{ fontWeight: "800" }}>{DEV_TOOLS_COPY.title}</Text>
      <Text style={{ fontWeight: "600" }}>{DEV_TOOLS_COPY.funnyWrong}</Text>
      <SegmentedControl options={OVERRIDE_OPTIONS} value={override} onChange={change} testIDPrefix="devtools-funny" />
      <Text testID="devtools-status" style={{ color: palette.muted, fontSize: FONT.sm }}>{status}</Text>
      <Text style={{ color: palette.muted, fontSize: FONT.xs }}>{DEV_TOOLS_COPY.hint}</Text>
    </View>
  );
}
