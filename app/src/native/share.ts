import { Platform, Share } from "react-native";
import { shareCompleted, shareContentFor, type SharePieces } from "../share";

/** 기기 공유 창을 연다. 닫거나 실패해도 결과 화면은 그대로다. completed 는 shareCompleted 의 판정(Android 는 닫아도 true)이고, 창을 못 열면 false 다. */
export function shareResult(pieces: SharePieces): Promise<{ completed: boolean }> {
  return Share.share(shareContentFor(pieces, Platform.OS)).then(
    (result) => ({ completed: shareCompleted(result.action, Share.dismissedAction) }),
    () => ({ completed: false }),
  );
}
