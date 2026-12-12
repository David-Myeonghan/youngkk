// Google 이 개발 · 시험용으로 공개한 아이디. 주인의 진짜 아이디가 아니다.
// 앱 아이디: https://developers.google.com/admob/ios/quick-start · https://developers.google.com/admob/android/quick-start (「Sample AdMob app ID」)
// 배너 단위: https://developers.google.com/admob/ios/banner · https://developers.google.com/admob/android/banner (「dedicated test ad unit ID」)
export const GOOGLE_TEST_IDS = {
  iosApp: "ca-app-pub-3940256099942544~1458002511",
  iosBanner: "ca-app-pub-3940256099942544/2435281174",
  androidApp: "ca-app-pub-3940256099942544~3347511713",
  androidBanner: "ca-app-pub-3940256099942544/9214589741",
} as const;

// 시험용 아이디는 모두 이 게시자 아래에 있다. 다른 형식의 시험 단위를 붙여도 스토어 지킴이 잡게 게시자로 본다.
const GOOGLE_TEST_PUBLISHER = "ca-app-pub-3940256099942544";

export const isGoogleTestId = (id: string): boolean => id.startsWith(`${GOOGLE_TEST_PUBLISHER}~`) || id.startsWith(`${GOOGLE_TEST_PUBLISHER}/`);

/**
 * iOS 추적 허용 창에 붙는 이유 문장. 광고 플러그인과 추적 플러그인이 같은 글을 쓴다(Info.plist 기본값, 한국어).
 * Apple 지침 5.1.1(ii) 참고 문서대로 무엇을 어디에 쓰는지 적은, 마침표로 끝나는 능동태 문장 하나다
 * (https://developer.apple.com/kr/help/app-review/guideline-reference/5-1-1-purpose-strings/).
 * 기기 언어가 영어(또는 한국어가 아닌 언어)면 app.config.ts 의 locales 가 영어 문장을 보인다.
 */
export const ADS_TRACKING_TEXT = "앱이 광고 식별자를 사용하여 결과 화면의 배너에 맞춤형 광고를 보여 줍니다.";
export const ADS_TRACKING_TEXT_EN = "The app uses your device's advertising identifier to show personalized ads in the banner on the results screen.";

export interface PlatformAds {
  appId: string;
  bannerId: string;
}

export interface AdsConfig {
  ios: PlatformAds;
  android: PlatformAds;
}

export type AdsEnv = Record<string, string | undefined>;

/** 아이디를 주는 환경 변수 이름. 값이 없으면 그 자리는 Google 시험용 아이디다. */
export const ADS_ENV = {
  ios: { appId: "ADMOB_IOS_APP_ID", bannerId: "EXPO_PUBLIC_ADMOB_IOS_BANNER_ID" },
  android: { appId: "ADMOB_ANDROID_APP_ID", bannerId: "EXPO_PUBLIC_ADMOB_ANDROID_BANNER_ID" },
} as const;

const SAMPLES: AdsConfig = {
  ios: { appId: GOOGLE_TEST_IDS.iosApp, bannerId: GOOGLE_TEST_IDS.iosBanner },
  android: { appId: GOOGLE_TEST_IDS.androidApp, bannerId: GOOGLE_TEST_IDS.androidBanner },
};

const SHAPE = {
  appId: { pattern: /^ca-app-pub-\d{16}~\d{10}$/, hint: "앱 아이디는 ca-app-pub-숫자16자리~숫자10자리" },
  bannerId: { pattern: /^ca-app-pub-\d{16}\/\d{10}$/, hint: "배너 단위 아이디는 ca-app-pub-숫자16자리/숫자10자리(앱 아이디의 ~ 가 아니라 /)" },
} as const;

export type AdsPlatform = keyof AdsConfig;
type Kind = keyof PlatformAds;

const KINDS: readonly Kind[] = ["appId", "bannerId"];

export class AdsSettingsError extends Error {}

export const present = (raw: string | undefined): string | undefined => (raw === undefined || raw.trim() === "" ? undefined : raw);

function resolveOne(env: AdsEnv, platform: AdsPlatform, kind: Kind): string {
  const name = ADS_ENV[platform][kind];
  const value = present(env[name])?.trim();
  if (value === undefined) return SAMPLES[platform][kind];
  if (!SHAPE[kind].pattern.test(value)) {
    throw new AdsSettingsError(`${name} 모양이 틀려요. ${SHAPE[kind].hint} 여야 해요. 받은 값: ${JSON.stringify(env[name])}`);
  }
  return value;
}

/**
 * 빌드 설정의 광고 아이디. 광고는 늘 빌드에 들어 있어서 앱 아이디가 없으면 SDK 가 시작하자마자 죽는다.
 * 그래서 비운 자리는 Google 시험용 아이디로 채우고, 스토어 빌드에 시험용이 남으면 releaseCheck 가 멈춘다.
 */
export function resolveAdsConfig(env: AdsEnv): AdsConfig {
  const platformAds = (platform: AdsPlatform): PlatformAds => ({ appId: resolveOne(env, platform, "appId"), bannerId: resolveOne(env, platform, "bannerId") });
  return { ios: platformAds("ios"), android: platformAds("android") };
}

function readPlatform(raw: unknown): PlatformAds | null {
  if (typeof raw !== "object" || raw === null || !("appId" in raw) || !("bannerId" in raw)) return null;
  const { appId, bannerId } = raw;
  if (typeof appId !== "string" || !SHAPE.appId.pattern.test(appId)) return null;
  if (typeof bannerId !== "string" || !SHAPE.bannerId.pattern.test(bannerId)) return null;
  return { appId, bannerId };
}

/** 앱 안에서 설정의 extra.ads 를 다시 검증해 읽는다. 모양이 틀리면 null 이고 광고를 요청하지 않는다. */
export function adsFromExtra(extra: unknown): AdsConfig | null {
  if (typeof extra !== "object" || extra === null || !("ads" in extra)) return null;
  const ads: unknown = extra.ads;
  if (typeof ads !== "object" || ads === null || !("ios" in ads) || !("android" in ads)) return null;
  const ios = readPlatform(ads.ios);
  const android = readPlatform(ads.android);
  return ios === null || android === null ? null : { ios, android };
}

export function bannerUnitId(config: AdsConfig, os: string): string | null {
  if (os === "ios") return config.ios.bannerId;
  if (os === "android") return config.android.bannerId;
  return null;
}

/** 스토어 빌드에서 시험용(또는 비운) 아이디로 남은 자리의 환경 변수 이름. */
export function testIdsLeft(config: AdsConfig, platform: AdsPlatform): string[] {
  return KINDS.filter((kind) => isGoogleTestId(config[platform][kind])).map((kind) => ADS_ENV[platform][kind]);
}
