import type { Word } from "@yk/quiz-core/types";
import { newRoundId } from "@yk/quiz-state/ids";
import { saveProgress, type KeyValue } from "@yk/quiz-state/progress";
import { startRound } from "@yk/quiz-state/session";
import { localDate } from "@yk/quiz-state/today";
import { rounds } from "./services";

export function beginNewRound(store: KeyValue, words: Word[]): void {
  const now = Date.now();
  const progress = startRound(words, { today: localDate(new Date(now)), roundId: newRoundId(), now });
  saveProgress(store, progress);
  rounds.begin({ store, progress, words, resumed: false });
}
