import { ROUND_SIZE } from "../../../quiz-core/round";
import { RESULT_COPY, resultTier, score } from "../../../quiz-core/score";
import type { Word } from "../../../quiz-core/types";
import type { Progress } from "../../../quiz-state/progress";
import type { SharePieces } from "../share";

export const RESULT_ACTIONS = { share: "공유하기", again: "한 판 더", home: "처음으로" } as const;

export interface ResultRow {
  wordId: string;
  word: string;
  meaning: string;
  correct: boolean;
}

/** 단어 줄의 맞힘 · 틀림 표시와 화면 읽기 글. 결과의 이번 판 줄, 단어장의 줄, 홈의 최근 푼 단어가 같은 것을 쓴다. */
export function markOf(word: string, correct: boolean): { mark: "맞힘" | "틀림"; label: string } {
  const mark = correct ? "맞힘" : "틀림";
  return { mark, label: `${word}, ${mark}` };
}

export interface ResultModel {
  score: string;
  scoreLabel: string;
  copy: string;
  /**
   * 기기 공유 창에 넘길 것. 공유 글의 「n점」과 웹 주소의 `?r=` 는 열 문제 판의 점수라서, 열 문제가 아닌 판
   * (작은 복습 판)은 null 이고 결과 화면에 「공유하기」가 없다.
   */
  share: (SharePieces & { text: string; url: string }) | null;
  rows: ResultRow[];
}

/** origin 은 공유 주소의 출처(EXPO_PUBLIC_WEB_URL 의 출처). 공유 글은 웹 결과 화면과 같은 모양이다. */
export function resultModel(progress: Progress, words: Word[], origin: string): ResultModel {
  const { correct, total } = score(progress.answers);
  const copy = RESULT_COPY["ko-KR"][resultTier(correct, total)];
  const byId = new Map(words.map((w) => [w.id, w]));
  // 판의 단어가 목록에 다 있는 것은 checkResume 이 이어 풀기 전에 확인한다(단어 목록은 켜는 동안 바뀌지 않는다).
  // 그래도 없는 단어는 줄을 만들 글이 없으므로 그 줄만 뺀다.
  const rows = progress.answers.flatMap((a): ResultRow[] => {
    const word = byId.get(a.wordId);
    if (word === undefined) return [];
    return [{ wordId: word.id, word: word.word, meaning: word.meaning, correct: a.correct }];
  });
  return {
    score: `${correct} / ${total}`,
    scoreLabel: `${total}문제 중 ${correct}개 맞혔어요.`,
    copy,
    share: total === ROUND_SIZE ? { title: "뭔말이야", text: `${correct}점 — ${copy}`, url: `${origin}/?r=${correct}` } : null,
    rows,
  };
}
