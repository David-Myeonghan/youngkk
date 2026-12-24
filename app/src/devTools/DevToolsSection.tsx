import { randomUUID } from "expo-crypto";
import { useState } from "react";
import { View } from "react-native";
import type { KeyValue } from "../../../quiz-state/progress";
import { loadOverride, saveOverride, type ExperimentDef, type Override } from "../flags/experiments";
import { installSeed } from "../flags/funnyWrong";
import { loadFlags } from "../flags/remoteFlags";
import { SegmentedControl } from "../ui/SegmentedControl";
import { Text } from "../ui/Text";
import { FONT, RADIUS, SPACE, usePalette } from "../ui/tokens";
import { DEV_TOOLS_COPY, DEV_TOOLS_EXPERIMENTS, devToolsStatus, overrideOptions } from "./model";

/** 실험 하나의 강제값 고르기. testID 는 devtools-<flag>-<자동|변형> 과 devtools-<flag>-status. */
function ExperimentRow({ store, def, seed }: { store: KeyValue; def: ExperimentDef; seed: string }) {
  const palette = usePalette();
  const [override, setOverride] = useState<Override>(() => loadOverride(store, def));
  const change = (next: Override) => {
    saveOverride(store, def, next);
    setOverride(loadOverride(store, def));
  };
  return (
    <View style={{ gap: SPACE.xs }}>
      <Text style={{ fontWeight: "600" }}>{def.label}</Text>
      <SegmentedControl options={overrideOptions(def)} value={override} onChange={change} testIDPrefix={`devtools-${def.flag}`} />
      <Text testID={`devtools-${def.flag}-status`} style={{ color: palette.muted, fontSize: FONT.sm }}>{devToolsStatus(loadFlags(store), def, seed)}</Text>
    </View>
  );
}

/** 설정 맨 아래의 테스트 도구. 부르는 쪽이 devToolsOn 일 때만 그린다. 실험마다 자동 · A · B 로 강제한다. */
export function DevToolsSection({ store }: { store: KeyValue }) {
  const palette = usePalette();
  const seed = installSeed(store, randomUUID);
  return (
    <View testID="devtools" style={{ marginTop: SPACE.lg, gap: SPACE.md, padding: SPACE.md, borderRadius: RADIUS.md, borderWidth: 1, borderColor: palette.line, backgroundColor: palette.surface }}>
      <Text accessibilityRole="header" style={{ fontWeight: "800" }}>{DEV_TOOLS_COPY.title}</Text>
      {DEV_TOOLS_EXPERIMENTS.map((def) => <ExperimentRow key={def.flag} store={store} def={def} seed={seed} />)}
      <Text style={{ color: palette.muted, fontSize: FONT.xs }}>{DEV_TOOLS_COPY.hint}</Text>
    </View>
  );
}
