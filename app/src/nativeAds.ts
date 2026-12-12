import Constants from "expo-constants";
import { getTrackingPermissionsAsync, PermissionStatus, requestTrackingPermissionsAsync } from "expo-tracking-transparency";
import { AppState, Platform } from "react-native";
import mobileAds, { AdsConsent } from "react-native-google-mobile-ads";
import { createAdsLaunch, waitUntilActive } from "./ads/launch";
import { createSignal } from "./ads/signal";
import { askTrackingUntilAnswered, type TrackingStatus } from "./ads/tracking";
import { adsFromExtra, bannerUnitId } from "./adsConfig";
import { createConsentGate, type ConsentFacts, type ConsentGate } from "./adsConsent";

const config = adsFromExtra(Constants.expoConfig?.extra);

/** 결과 화면 배너의 단위 아이디. 설정을 못 읽었거나 두 OS 가 아니면 null 이고 배너가 없다. */
export const resultBannerUnitId = config === null ? null : bannerUnitId(config, Platform.OS);

async function gather(): Promise<ConsentFacts> {
  // 켤 때마다 동의 정보를 새로 받고, 필요한 지역이면 동의 창을 띄운다. 이 단계가 실패해도 라이브러리 문서대로
  // 지난 실행의 동의 상태(getConsentInfo)로 광고를 요청할 수 있는지 본다.
  try {
    await AdsConsent.gatherConsent();
  } catch (error) {
    console.warn("[ads] 동의 정보를 새로 받지 못해 지난 동의 상태로 판단해요", error);
  }
  const { canRequestAds } = await AdsConsent.getConsentInfo();
  const gdprApplies = await AdsConsent.getGdprApplies();
  const purposeOneConsented = gdprApplies && (await AdsConsent.getPurposeConsents()).startsWith("1");
  const choices = await AdsConsent.getUserChoices();
  return { canRequestAds, gdprApplies, purposeOneConsented, selectedPersonalised: choices.selectPersonalisedAds };
}

const appActivity = {
  current: () => AppState.currentState,
  onChange: (listener: (state: string) => void) => {
    const subscription = AppState.addEventListener("change", listener);
    return () => subscription.remove();
  },
};

const trackingStatus = (response: { status: PermissionStatus }): TrackingStatus =>
  response.status === PermissionStatus.GRANTED ? "granted" : response.status === PermissionStatus.DENIED ? "denied" : "undetermined";

// 이미 답한 사람에게는 다시 묻지 않는다. 아직 안 정해졌을 때만, 앱이 앞에 있을 때 시스템 창을 청하고,
// 창 없이 끝나면 간격을 두고 다시 청한다(ads/tracking.ts).
const requestTracking = (): Promise<boolean> =>
  askTrackingUntilAnswered({
    status: async () => trackingStatus(await getTrackingPermissionsAsync()),
    request: async () => trackingStatus(await requestTrackingPermissionsAsync()),
    waitUntilActive: () => waitUntilActive(appActivity),
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  });

async function initialize(): Promise<void> {
  await mobileAds().initialize();
}

// 설정을 못 읽은 빌드는 광고를 요청하지 않는다. 추적 창도 묻지 않고 바로 끝내서 사용 기록 카드가 막히지 않게 한다.
const gate: ConsentGate =
  config === null
    ? async () => {
        console.error("[ads] 앱 설정의 광고 아이디를 읽지 못해 광고를 요청하지 않아요");
        return { ok: false };
      }
    : createConsentGate({ gather, initialize, requestTracking: Platform.OS === "ios" ? requestTracking : undefined });

const homeShown = createSignal();

/** 홈 화면이 처음 그려졌을 때 부른다. 광고 쪽 순서는 이 뒤에만 돈다. 두 번째부터는 아무 일도 없다. */
export const markHomeShown = homeShown.fire;

export const adsLaunch = createAdsLaunch({ gate, whenHomeShown: homeShown.done });
