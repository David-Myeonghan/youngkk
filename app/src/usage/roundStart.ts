import type { Word } from "../../../quiz-core/types";
import type { Progress } from "../../../quiz-state/progress";
import { exposures, roundStartProps } from "../../../telemetry/props";
import type { Usage } from "./telemetry";

/**
 * 판을 시작하거나 이어 풀 때 부른다. round_start 를 보내고, 실험 중에 만든 판이면 실험마다 experiment_exposure 를 한 건씩 보낸다.
 * 노출은 판마다 나가지만 서버는 기기마다 한 번만 센다. 「보내기」 전에 시작한 판이면 둘 다 나가지 않는다.
 */
export function trackRoundStart(usage: Pick<Usage, "trackRound">, progress: Progress, words: Word[], resumed: boolean): void {
  usage.trackRound(progress.startedAt, "round_start", roundStartProps(progress, words, resumed));
  for (const arm of exposures(progress)) usage.trackRound(progress.startedAt, "experiment_exposure", arm);
}
