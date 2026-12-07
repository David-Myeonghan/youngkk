import type { RefObject } from "react";
import { PixelRatio, Platform, Share, findNodeHandle, type HostInstance } from "react-native";
import { captureRef, releaseCapture } from "react-native-view-shot";
import { captureSize } from "../quiz/resultCard";
import { shareText, shareWithCard, type ShareEnv, type SharePieces } from "../share";

/** 이 기기의 공유 창. 단어 공유와 결과 공유가 같은 것을 쓴다. */
const DEVICE: ShareEnv = {
  platform: Platform.OS,
  open: (content) => Share.share(content),
  dismissedAction: Share.dismissedAction,
  release: releaseCapture,
};

/** 기기 공유 창에 글과 주소를 넘긴다(단어 화면). 닫거나 실패해도 화면은 그대로다. share.ts 의 shareText 를 보라. */
export function shareResult(pieces: SharePieces): Promise<{ completed: boolean }> {
  return shareText(pieces, DEVICE);
}

/** 화면 밖에 그려 둔 결과 카드를 1080 x 1350 PNG 임시 파일로 찍는다. 카드가 아직 없으면 null. */
export const captureCard = (ref: RefObject<HostInstance | null>) => (): Promise<string | null> => {
  const tag = ref.current === null ? null : findNodeHandle(ref.current);
  return typeof tag !== "number" ? Promise.resolve(null) : captureRef(tag, { format: "png", result: "tmpfile", ...captureSize(PixelRatio.get()) });
};

/**
 * 결과 카드 그림과 글을 기기 공유 창으로 넘긴다. 그림을 못 만들면 글만 공유한다(share.ts 의 shareWithCard). 끝나면 찍은 파일을 지운다.
 * 이 함수는 던지지 않는다.
 */
export function shareResultCard(capture: () => Promise<string | null>, pieces: SharePieces): Promise<{ completed: boolean; withImage: boolean }> {
  return shareWithCard(capture, pieces, DEVICE);
}
