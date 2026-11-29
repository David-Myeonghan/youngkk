import type { Word } from "../../../quiz-core/types";
import { match } from "ts-pattern";
import { summary, wrongWordIds, type History } from "../history/history";
import { CARD_COPY } from "./questionModel";
import type { RoundState } from "./roundFlow";

// 웹 홈(web/src/activities/Home.tsx)과 같은 글.
export const HOME_COPY = { title: "뭔말이야", reply: "요즘 말, 얼마나 알아요?", start: "시작", restart: "새로 시작" } as const;

// 웹(web/src/app/screen.tsx)과 같은 글. 판을 버리고 홈으로 돌아온 이유를 한 줄로 알린다.
export const NOTICE = { wordsChanged: "단어가 바뀌어서 새로 시작해요.", expired: "시간이 지나서 새로 시작해요." } as const;

export interface HomeInput {
  words: Word[];
  round: RoundState;
  history: History;
  notice: string | null;
}

export interface HomeModel {
  primary: { kind: "start"; label: string } | { kind: "resume"; label: string } | { kind: "result"; label: string };
  /** 이어 풀 판 · 결과를 못 본 판이 있을 때만 「새로 시작」을 같이 보인다. */
  restart: boolean;
  /** 푼 판 수 · 아는 말 수 한 줄. 아무것도 풀지 않았으면 null. */
  record: string | null;
  /** 지금 목록에 있는, 마지막에 틀린 단어 수. 없으면 null. */
  review: { count: number } | null;
  notice: string | null;
}

export function homeModel({ words, round, history, notice }: HomeInput): HomeModel {
  const { rounds, known, seen } = summary(history);
  const wrong = wrongWordIds(history, words).length;
  return {
    primary: match(round)
      .with({ kind: "none" }, () => ({ kind: "start" as const, label: HOME_COPY.start }))
      .with({ kind: "resume" }, ({ progress }) => ({
        kind: "resume" as const,
        label: `이어 풀기 (${progress.answers.length}/${progress.wordIds.length})`,
      }))
      // 단어 카드의 마지막 버튼과 같은 글이다
      .with({ kind: "result" }, () => ({ kind: "result" as const, label: CARD_COPY.result }))
      .exhaustive(),
    restart: round.kind !== "none",
    record: rounds > 0 || seen > 0 ? `지금까지 ${rounds}판 풀었고, 아는 말은 ${known}개예요.` : null,
    review: wrong > 0 ? { count: wrong } : null,
    notice,
  };
}
