import { Platform, Share } from "react-native";
import { shareContentFor, type SharePieces } from "../host";

/** 기기 공유 창을 연다. 닫거나 실패해도 결과 화면은 그대로다. completed 는 고른 곳으로 보냈는지(닫았거나 실패하면 false). */
export function shareResult(pieces: SharePieces): Promise<{ completed: boolean }> {
  return Share.share(shareContentFor(pieces, Platform.OS)).then(
    (result) => ({ completed: result.action !== Share.dismissedAction }),
    () => ({ completed: false }),
  );
}
