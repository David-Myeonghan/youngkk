import { ROUND_SIZE } from "../../../quiz-core/round";
import { RESULT_COPY, RESULT_COPY_NEW, resultTier, score } from "../../../quiz-core/score";
import { armsParam } from "../../../quiz-core/shareArms";
import type { Word } from "../../../quiz-core/types";
import type { Progress, ShareLabel } from "../../../quiz-state/progress";
import type { SharePieces } from "../share";

export const RESULT_ACTIONS = { again: "한 판 더", home: "처음으로" } as const;

/** 결과 화면 공유 버튼 글. share-label 실험의 A(share) · B(quiz). */
export const SHARE_LABELS: Record<ShareLabel, string> = { share: "공유하기", quiz: "친구한테 문제 내기" };

/**
 * 공유 주소. 열 문제 판의 점수(r)와, 실험 중에 만든 판이면 실험 묶음(x, 예 share-label-1.quiz~result-copy-1.now)을 붙인다.
 * 웹 소개 페이지가 x 를 읽어 share_open 을 보낸다. 테스트 도구로 고른 실험이 하나라도 있으면 x 를 붙이지 않는다(열림 숫자에서 뺀다).
 */
export function shareUrl(origin: string, correct: number, progress: Progress): string {
  const arms = progress.arms ?? [];
  const x = arms.some((a) => a.forced === true) ? null : armsParam(arms);
  return x === null ? `${origin}/?r=${correct}` : `${origin}/?r=${correct}&x=${x}`;
}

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
  /** 공유 버튼 글(판의 shareLabel). */
  shareLabel: string;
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
  const copy = (progress.resultCopy === "new" ? RESULT_COPY_NEW : RESULT_COPY)["ko-KR"][resultTier(correct, total)];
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
    shareLabel: SHARE_LABELS[progress.shareLabel ?? "share"],
    share: total === ROUND_SIZE ? { title: "모래", text: `${correct}점 — ${copy}`, url: shareUrl(origin, correct, progress) } : null,
    rows,
  };
}
