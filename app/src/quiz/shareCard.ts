import type { Word } from "../../../quiz-core/types";
import type { ResultModel } from "./resultModel";
import { wordShare } from "./wordContentModel";

/** 공유 그림의 픽셀 크기. 인스타 피드의 4:5 한 크기만 만든다. 결과 카드와 단어 카드가 같다. */
export const CARD_IMAGE = { width: 1080, height: 1350 } as const;
/** 카드를 그리는 틀(pt). 3배 화면에서 찍으면 그대로 1080 x 1350 이다. */
export const CARD_LAYOUT = { width: 360, height: 450 } as const;

/** 결과 카드에 쓰는 것. 푼 단어는 단어만 싣는다. 뜻과 맞힘 여부는 넣지 않는다(받는 사람에게 답을 미리 보여 주지 않으려고). */
export interface ResultCardContent {
  score: string;
  copy: string;
  /** 이번 판에 푼 단어(푼 순서). 카드 오른쪽에 세로로 놓는다. */
  words: string[];
  /** 카드 맨 아래의 사이트 이름(공유 주소의 호스트, 포트 포함). */
  site: string;
}

/** 단어 카드에 쓰는 것. 공유 글(「단어: 뜻」)과 같은 단어 · 뜻에 첫 예문 하나를 더한다. */
export interface WordCardContent {
  word: string;
  meaning: string;
  /** 첫 예문. 예문이 없는 단어는 null 이고 카드에 예문 칸이 없다. */
  example: string | null;
  /** 카드 맨 아래의 사이트 이름(공유 주소의 호스트, 포트 포함). */
  site: string;
}

/**
 * 공유 주소의 호스트(포트 포함). 공유 주소는 config 가 검사한 출처(스킴://호스트[:포트])에 경로나 `?r=` 를 붙인 것이라서,
 * 스킴과 경로 이하를 떼면 호스트가 남는다.
 */
const siteOf = (url: string): string => url.replace(/^[a-z][a-z0-9+.-]*:\/\//i, "").replace(/[/?#].*$/, "");

/** 공유가 없는 판(열 문제가 아닌 작은 복습 판)은 카드도 없다. */
export function resultCard(model: ResultModel): ResultCardContent | null {
  if (model.share === null) return null;
  return { score: model.score, copy: model.copy, words: model.rows.map((row) => row.word), site: siteOf(model.share.url) };
}

/** 단어 화면의 「공유하기」가 붙이는 카드. origin 은 EXPO_PUBLIC_WEB_URL 의 출처(wordShare 와 같다). */
export const wordCard = (word: Word, origin: string): WordCardContent => ({
  word: word.word,
  meaning: word.meaning,
  example: word.examples[0] ?? null,
  site: siteOf(wordShare(word, origin).url),
});

/**
 * 찍을 크기(pt). react-native-view-shot 은 iOS 에서 width · height 를 pt 로 받아 기기 배율을 곱한 픽셀로 그린다.
 * 그래서 픽셀 크기를 배율로 나눠 주면 기기와 상관없이 1080 x 1350 그림이 나온다.
 */
export const captureSize = (pixelRatio: number): { width: number; height: number } => ({
  width: CARD_IMAGE.width / pixelRatio,
  height: CARD_IMAGE.height / pixelRatio,
});
