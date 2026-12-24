// 지금 기기에서 새 판의 화면 값 · 실험 칸. 화면이 판을 만들 때(beginRound · beginReview) 넘긴다.
import { randomUUID } from "expo-crypto";
import type { KeyValue, RoundChoice } from "../../../quiz-state/progress";
import { devToolsOn } from "../devTools";
import { chooseRound, loadOverride } from "./experiments";
import { installSeed } from "./installSeed";
import { loadFlags } from "./remoteFlags";

/** 보관한 flag · 기기의 설치 값 · (테스트 도구가 켜진 빌드만) 실험마다의 강제값으로 정한다. */
export function currentRoundChoice(store: KeyValue): RoundChoice {
  return chooseRound(loadFlags(store), installSeed(store, randomUUID), (def) => (devToolsOn ? loadOverride(store, def) : "auto"));
}
