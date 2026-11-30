import { useEffect, useRef, useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { BannerAd, BannerAdSize, useForeground } from "react-native-google-mobile-ads";
import type { ConsentOutcome } from "../adsConsent";
import { adsLaunch, resultBannerUnitId } from "../nativeAds";
import { SPACE, usePalette } from "./tokens";

/**
 * 결과 화면 맨 아래의 붙박이 적응형 배너 하나. 동의 결과가 「요청 불가」이거나, 광고를 못 받았거나(연결 없음 포함),
 * 아직 받는 중이면 자리를 접는다(높이 0). 빈 상자나 오류 글을 보이지 않는다.
 */
export function ResultBanner() {
  const [outcome, setOutcome] = useState<ConsentOutcome | null>(null);
  const [loaded, setLoaded] = useState(false);
  const banner = useRef<BannerAd>(null);
  const palette = usePalette();

  useEffect(() => {
    let live = true;
    void adsLaunch.ready().then((next) => {
      if (live) setOutcome(next);
    });
    return () => {
      live = false;
    };
  }, []);

  // iOS 는 앱이 뒤에 있는 동안 광고의 웹 화면이 끝날 수 있어서, 앞으로 돌아오면 새로 받는다(라이브러리 배너 문서의 권고).
  useForeground(() => {
    if (Platform.OS === "ios") banner.current?.load();
  });

  if (outcome === null || !outcome.ok || resultBannerUnitId === null) return null;
  return (
    // 보일 때는 위에 가는 선과 틈을 두어 결과 목록의 단어 줄과 붙지 않게 한다. 접힐 때는 그 선 · 틈도 함께 접는다.
    <View
      testID={loaded ? "result-banner" : undefined}
      style={
        loaded
          ? { alignSelf: "stretch", alignItems: "center", paddingTop: SPACE.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.line }
          : { height: 0, overflow: "hidden" }
      }
    >
      <BannerAd
        ref={banner}
        unitId={resultBannerUnitId}
        size={BannerAdSize.LARGE_ANCHORED_ADAPTIVE_BANNER}
        requestOptions={{ requestNonPersonalizedAdsOnly: outcome.nonPersonalized }}
        onAdLoaded={() => setLoaded(true)}
        onAdFailedToLoad={(error) => {
          console.warn("[ads] 결과 화면 배너를 받지 못해 자리를 접어요", error.message);
          setLoaded(false);
        }}
      />
    </View>
  );
}
