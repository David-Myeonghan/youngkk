import type { ExpoConfig } from "expo/config";
import pkg from "./package.json";
import { PRIVACY_CONTACT } from "../tools/privacy/contact.ts";
import { SKAD_NETWORK_ITEMS } from "./src/ads/skAdNetworks.ts";
import { BLOCKED_PERMISSIONS } from "./src/androidPermissions.ts";
import { ADS_TRACKING_TEXT, ADS_TRACKING_TEXT_EN, present, resolveAdsConfig } from "./src/adsConfig.ts";
import { PLACEHOLDER_IDENTIFIER, adsCheckDeferred, assertReleaseReady } from "./src/releaseCheck.ts";
import { PHOTO_ADD_TEXT, PHOTO_ADD_TEXT_EN } from "./src/share.ts";
import { THEME } from "./src/theme.ts";
import { readBundledWordCount, readBundledWordSource } from "./src/words/countFile.ts";

const filled = (raw: string | undefined): string | undefined => present(raw)?.trim();

// 식별자는 여기 한 곳에서만 정한다. 비우면 자리표시 값이고, production 빌드는 이 값이면 멈춘다.
const APP_IDENTIFIER = filled(process.env.APP_IDENTIFIER) ?? PLACEHOLDER_IDENTIFIER;
const EAS_PROJECT_ID = filled(process.env.EAS_PROJECT_ID);
// 비운 아이디는 Google 시험용으로 채운다. 스토어 빌드에 시험용이 남으면 아래 지킴이 멈춘다.
const ads = resolveAdsConfig(process.env);

assertReleaseReady({
  profile: filled(process.env.EAS_BUILD_PROFILE) ?? filled(process.env.APP_PROFILE),
  platform: filled(process.env.EAS_BUILD_PLATFORM),
  ads,
  identifier: APP_IDENTIFIER,
  webUrl: process.env.EXPO_PUBLIC_WEB_URL,
  projectId: EAS_PROJECT_ID,
  privacyContact: PRIVACY_CONTACT,
  bundledWordCount: readBundledWordCount(),
  bundledWordSource: readBundledWordSource(),
  adsDeferred: adsCheckDeferred(process.env, filled(process.env.EAS_BUILD_PLATFORM)),
});

// 로컬 알림만 쓴다. 플러그인 기본값은 iOS 푸시 권한(aps-environment)을 더하므로 끈다.
const notifications: NonNullable<ExpoConfig["plugins"]>[number] = ["expo-notifications", { enableRemoteNotifications: false }];

const splash: NonNullable<ExpoConfig["plugins"]>[number] = [
  "expo-splash-screen",
  { image: "./assets/splash.png", imageWidth: 200, backgroundColor: THEME.light.background, dark: { image: "./assets/splash.png", backgroundColor: THEME.dark.background } },
];

// 결과 화면의 배너. 동의 정보를 받고 SDK 를 초기화하기 전에는 측정을 시작하지 않는다(delayAppMeasurementInit).
const adsPlugin: NonNullable<ExpoConfig["plugins"]>[number] = [
  "react-native-google-mobile-ads",
  {
    iosAppId: ads.ios.appId,
    androidAppId: ads.android.appId,
    delayAppMeasurementInit: true,
    userTrackingUsageDescription: ADS_TRACKING_TEXT,
    skAdNetworkItems: [...SKAD_NETWORK_ITEMS],
  },
];

const plugins: NonNullable<ExpoConfig["plugins"]> = [notifications, splash, adsPlugin, ["expo-tracking-transparency", { userTrackingPermission: ADS_TRACKING_TEXT }]];

// 권한 창의 이유 문장을 기기 언어로 보인다: 한국어 기기는 ko.lproj, 그 밖은 en.lproj(번들 기본 지역이 en)의 InfoPlist.strings.
// Apple 지침 5.1.1(ii) 참고 문서: 현지화한 앱은 이유 문장도 현지화한다. 화면 글은 한국어뿐이다.
const locales: NonNullable<ExpoConfig["locales"]> = {
  ko: { ios: { NSUserTrackingUsageDescription: ADS_TRACKING_TEXT, NSPhotoLibraryAddUsageDescription: PHOTO_ADD_TEXT } },
  en: { ios: { NSUserTrackingUsageDescription: ADS_TRACKING_TEXT_EN, NSPhotoLibraryAddUsageDescription: PHOTO_ADD_TEXT_EN } },
};

const config: ExpoConfig = {
  name: "모래",
  slug: "youngkk",
  version: pkg.version,
  orientation: "portrait",
  userInterfaceStyle: "automatic",
  icon: "./assets/icon.png",
  ios: {
    bundleIdentifier: APP_IDENTIFIER,
    supportsTablet: false,
    config: { usesNonExemptEncryption: false },
    // 공유 카드(결과 · 단어)를 공유 창의 「이미지 저장」으로 사진 보관함에 넣을 때만 쓴다(쓰기 전용). 사진을 읽는 문구는 넣지 않는다.
    infoPlist: { NSPhotoLibraryAddUsageDescription: PHOTO_ADD_TEXT },
  },
  android: {
    package: APP_IDENTIFIER,
    // 값을 안 주면 프리빌드가 자동 백업을 켠다. 푼 기록이 계정 백업에 실려 다시 깔 때 돌아오지 않게 끈다(방침의 「안드로이드 앱은 자동 백업을 꺼 두었습니다」).
    allowBackup: false,
    blockedPermissions: [...BLOCKED_PERMISSIONS],
    adaptiveIcon: { foregroundImage: "./assets/adaptive-icon.png", backgroundColor: THEME.light.accent },
  },
  plugins,
  locales,
  extra: { ads, ...(EAS_PROJECT_ID === undefined ? {} : { eas: { projectId: EAS_PROJECT_ID } }) },
};

export default config;
