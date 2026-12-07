import type { ResultModel } from "./resultModel";

/** 공유 그림의 픽셀 크기. 인스타 피드의 4:5 한 크기만 만든다. */
export const CARD_IMAGE = { width: 1080, height: 1350 } as const;
/** 카드를 그리는 틀(pt). 3배 화면에서 찍으면 그대로 1080 x 1350 이다. */
export const CARD_LAYOUT = { width: 360, height: 450 } as const;

/** 카드에 쓰는 것. 틀린 단어 목록은 넣지 않는다(받는 사람에게 답을 미리 보여 주지 않으려고). */
export interface ResultCardContent {
  score: string;
  copy: string;
  /** 카드 맨 아래의 사이트 이름(공유 주소의 호스트, 포트 포함). */
  site: string;
}

/** 공유가 없는 판(열 문제가 아닌 작은 복습 판)은 카드도 없다. */
export function resultCard(model: ResultModel): ResultCardContent | null {
  if (model.share === null) return null;
  // 공유 주소는 config 가 검사한 출처(스킴://호스트[:포트])에 `/?r=` 를 붙인 것이다. 스킴과 경로 이하를 떼면 호스트가 남는다.
  const site = model.share.url.replace(/^[a-z][a-z0-9+.-]*:\/\//i, "").replace(/[/?#].*$/, "");
  return { score: model.score, copy: model.copy, site };
}

/**
 * 찍을 크기(pt). react-native-view-shot 은 iOS 에서 width · height 를 pt 로 받아 기기 배율을 곱한 픽셀로 그린다.
 * 그래서 픽셀 크기를 배율로 나눠 주면 기기와 상관없이 1080 x 1350 그림이 나온다.
 */
export const captureSize = (pixelRatio: number): { width: number; height: number } => ({
  width: CARD_IMAGE.width / pixelRatio,
  height: CARD_IMAGE.height / pixelRatio,
});
