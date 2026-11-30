import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ADS_ENV, AdsSettingsError, GOOGLE_TEST_IDS, adsFromExtra, bannerUnitId, isGoogleTestId, resolveAdsConfig } from "./adsConfig";

const OWN_IOS_APP = "ca-app-pub-1111111111111111~2222222222";
const OWN_IOS_UNIT = "ca-app-pub-1111111111111111/3333333333";
const OWN_ANDROID_APP = "ca-app-pub-1111111111111111~4444444444";
const OWN_ANDROID_UNIT = "ca-app-pub-1111111111111111/5555555555";

const SAMPLES = {
  ios: { appId: GOOGLE_TEST_IDS.iosApp, bannerId: GOOGLE_TEST_IDS.iosBanner },
  android: { appId: GOOGLE_TEST_IDS.androidApp, bannerId: GOOGLE_TEST_IDS.androidBanner },
};

describe("GOOGLE_TEST_IDS", () => {
  it("Google 이 공개한 시험용 아이디 그대로다 (뜻: 한 글자라도 틀리면 시험 광고 대신 오류가 온다)", () => {
    expect(GOOGLE_TEST_IDS).toEqual({
      iosApp: "ca-app-pub-3940256099942544~1458002511",
      iosBanner: "ca-app-pub-3940256099942544/2435281174",
      androidApp: "ca-app-pub-3940256099942544~3347511713",
      androidBanner: "ca-app-pub-3940256099942544/9214589741",
    });
  });
});

describe("resolveAdsConfig", () => {
  it("아무것도 안 주면 두 OS 모두 Google 시험용 아이디 (뜻: 개발 · 시뮬레이터 빌드가 앱 아이디 없이 시작하자마자 죽으면 잡힘)", () => {
    expect(resolveAdsConfig({})).toEqual(SAMPLES);
    expect(resolveAdsConfig({ [ADS_ENV.ios.appId]: " ", [ADS_ENV.android.bannerId]: "" })).toEqual(SAMPLES);
  });

  it("iOS 아이디만 있어도 받는다 — 안드로이드는 시험용으로 남는다 (뜻: 두 OS 를 함께 요구하면 잡힘)", () => {
    expect(resolveAdsConfig({ [ADS_ENV.ios.appId]: OWN_IOS_APP, [ADS_ENV.ios.bannerId]: OWN_IOS_UNIT })).toEqual({
      ios: { appId: OWN_IOS_APP, bannerId: OWN_IOS_UNIT },
      android: SAMPLES.android,
    });
  });

  it("준 값은 앞뒤 공백을 자르고 그대로 쓴다 (뜻: trim 을 빼거나 값을 섞으면 잡힘)", () => {
    const env = {
      [ADS_ENV.ios.appId]: ` ${OWN_IOS_APP}\n`,
      [ADS_ENV.ios.bannerId]: OWN_IOS_UNIT,
      [ADS_ENV.android.appId]: OWN_ANDROID_APP,
      [ADS_ENV.android.bannerId]: ` ${OWN_ANDROID_UNIT}`,
    };
    expect(resolveAdsConfig(env)).toEqual({
      ios: { appId: OWN_IOS_APP, bannerId: OWN_IOS_UNIT },
      android: { appId: OWN_ANDROID_APP, bannerId: OWN_ANDROID_UNIT },
    });
  });

  it.each(["x", OWN_IOS_UNIT, "ca-app-pub-123~456", `${OWN_IOS_APP}x`])("앱 아이디 모양이 틀리면 조용히 넘기지 않고 멈춘다: %s", (bad) => {
    for (const key of [ADS_ENV.ios.appId, ADS_ENV.android.appId]) {
      expect(() => resolveAdsConfig({ [key]: bad })).toThrow(AdsSettingsError);
      expect(() => resolveAdsConfig({ [key]: bad })).toThrow(new RegExp(key));
    }
  });

  it("배너 단위 자리에 앱 아이디(~)를 붙이면 멈춘다 (뜻: 모양 검사를 빼면 잡힘)", () => {
    for (const key of [ADS_ENV.ios.bannerId, ADS_ENV.android.bannerId]) {
      expect(() => resolveAdsConfig({ [key]: OWN_IOS_APP })).toThrow(AdsSettingsError);
      expect(() => resolveAdsConfig({ [key]: OWN_IOS_APP })).toThrow(/배너 단위/);
    }
  });
});

describe("isGoogleTestId", () => {
  it("Google 시험용 게시자의 앱 · 단위 아이디는 모두 시험용이다 (다른 형식의 시험 단위도)", () => {
    for (const id of [...Object.values(GOOGLE_TEST_IDS), "ca-app-pub-3940256099942544/4411468910"]) expect(isGoogleTestId(id)).toBe(true);
  });

  it("다른 게시자의 아이디는 시험용이 아니다 (뜻: 늘 참이면 스토어 빌드가 늘 멈춘다)", () => {
    for (const id of [OWN_IOS_APP, OWN_IOS_UNIT, "ca-app-pub-39402560995425440/1"]) expect(isGoogleTestId(id)).toBe(false);
  });
});

describe("bannerUnitId", () => {
  const config = resolveAdsConfig({ [ADS_ENV.ios.bannerId]: OWN_IOS_UNIT });
  it("OS 마다 그 OS 의 단위 아이디 (뜻: 두 OS 를 바꿔 쓰면 잡힘)", () => {
    expect(bannerUnitId(config, "ios")).toBe(OWN_IOS_UNIT);
    expect(bannerUnitId(config, "android")).toBe(GOOGLE_TEST_IDS.androidBanner);
  });
  it("두 OS 가 아니면 배너가 없다", () => {
    expect(bannerUnitId(config, "web")).toBeNull();
  });
});

describe("adsFromExtra", () => {
  it("앱 설정의 extra.ads 를 다시 검증해 읽는다", () => {
    const config = resolveAdsConfig({ [ADS_ENV.ios.appId]: OWN_IOS_APP });
    expect(adsFromExtra({ ads: config })).toEqual(config);
  });

  it("없거나 모양이 틀리면 null — 광고를 요청하지 않는다 (뜻: 런타임이 extra 를 믿고 아무 값이나 쓰면 잡힘)", () => {
    const bad = [undefined, null, {}, { ads: null }, { ads: { ios: SAMPLES.ios } }, { ads: { ...SAMPLES, ios: { appId: "x", bannerId: SAMPLES.ios.bannerId } } }];
    for (const extra of bad) expect(adsFromExtra(extra)).toBeNull();
  });
});

describe("app/package.json", () => {
  it("광고 · 추적 모듈을 자동 연결에서 빼지 않는다 (뜻: 다시 제외하면 광고 코드가 빌드에 없어 시작하자마자 죽는다)", () => {
    const pkg: { expo?: { autolinking?: { exclude?: string[] } } } = JSON.parse(readFileSync(join(import.meta.dirname, "..", "package.json"), "utf8"));
    const excluded = pkg.expo?.autolinking?.exclude ?? [];
    expect(excluded).not.toContain("react-native-google-mobile-ads");
    expect(excluded).not.toContain("expo-tracking-transparency");
  });
});
