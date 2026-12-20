// 지금 기기에서 새 판의 웃긴 오답 · 실험 칸. 화면이 판을 만들 때(beginRound · beginReview) 넘긴다.
import { randomUUID } from "expo-crypto";
import type { KeyValue } from "../../../quiz-state/progress";
import { devToolsOn } from "../devTools";
import type { RoundChoice } from "../quiz/roundFlow";
import { chooseFunnyWrong, installSeed, loadOverride } from "./funnyWrong";
import { loadFlags } from "./remoteFlags";

/** 보관한 flag · 기기의 설치 값 · (테스트 도구가 켜진 빌드만) 강제값으로 정한다. */
export function currentRoundChoice(store: KeyValue): RoundChoice {
  return chooseFunnyWrong(loadFlags(store), installSeed(store, randomUUID), devToolsOn ? loadOverride(store) : "auto");
}
