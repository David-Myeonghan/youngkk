import type { RefObject } from "react";
import { PixelRatio, Platform, Share, findNodeHandle, type HostInstance } from "react-native";
import { captureRef, releaseCapture } from "react-native-view-shot";
import { captureSize } from "../quiz/resultCard";
import { shareCompleted, shareContentFor, shareWithCard, type SharePieces } from "../share";

/** 기기 공유 창을 연다. 닫거나 실패해도 결과 화면은 그대로다. completed 는 shareCompleted 의 판정(Android 는 닫아도 true)이고, 창을 못 열면 false 다. */
export function shareResult(pieces: SharePieces): Promise<{ completed: boolean }> {
  return Share.share(shareContentFor(pieces, Platform.OS)).then(
    (result) => ({ completed: shareCompleted(result.action, Share.dismissedAction) }),
    () => ({ completed: false }),
  );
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
  return shareWithCard(capture, pieces, {
    platform: Platform.OS,
    open: (content) => Share.share(content),
    dismissedAction: Share.dismissedAction,
    release: releaseCapture,
  });
}
