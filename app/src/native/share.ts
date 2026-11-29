import { Platform, Share } from "react-native";
import { shareContentFor, type SharePieces } from "../host";

/** 기기 공유 창을 연다. 닫거나 실패해도 결과 화면은 그대로다. */
export function shareResult(pieces: SharePieces): Promise<void> {
  return Share.share(shareContentFor(pieces, Platform.OS)).then(
    () => undefined,
    () => undefined,
  );
}
