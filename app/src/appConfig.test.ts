import { afterEach, describe, expect, it, vi } from "vitest";
import type { ExpoConfig } from "expo/config";
import { ADS_TRACKING_TEXT, ADS_TRACKING_TEXT_EN, GOOGLE_TEST_IDS } from "./adsConfig";
import { SKAD_NETWORK_ITEMS } from "./ads/skAdNetworks";
import { PHOTO_ADD_TEXT, PHOTO_ADD_TEXT_EN } from "./share";

const VALID = {
  EAS_BUILD_PROFILE: "production",
  APP_IDENTIFIER: "kr.mynmal.app",
  EXPO_PUBLIC_WEB_URL: "https://quiz.example.com",
  EAS_PROJECT_ID: "11111111-2222-3333-4444-555555555555",
  ADMOB_IOS_APP_ID: "ca-app-pub-1111111111111111~2222222222",
  EXPO_PUBLIC_ADMOB_IOS_BANNER_ID: "ca-app-pub-1111111111111111/3333333333",
};

const ENV_KEYS = [
  "EAS_BUILD",
  "EAS_BUILD_PROFILE",
  "EAS_BUILD_PLATFORM",
  "APP_PROFILE",
  "APP_IDENTIFIER",
  "EXPO_PUBLIC_WEB_URL",
  "EAS_PROJECT_ID",
  "ADMOB_IOS_APP_ID",
  "ADMOB_ANDROID_APP_ID",
  "EXPO_PUBLIC_ADMOB_IOS_BANNER_ID",
  "EXPO_PUBLIC_ADMOB_ANDROID_BANNER_ID",
];

const pluginOptions = (plugins: ExpoConfig["plugins"]) =>
  new Map((plugins ?? []).flatMap((plugin) => (Array.isArray(plugin) ? [[plugin[0], plugin[1]] as const] : [[plugin, undefined] as const])));

// 꾸러미 단어 파일은 만들어 쓰는 파일이라 이 시험은 실제 파일에 기대지 않는다. 기본은 실서버에 게시된 단어 수(86)와,
// VALID 의 웹 주소와 같은 출처다.
async function load(env: Record<string, string>, contact?: string, words: number | null = 86, source: string | null = VALID.EXPO_PUBLIC_WEB_URL) {
  vi.resetModules();
  vi.doMock("./words/countFile", async (importOriginal) => ({
    ...(await importOriginal<object>()),
    readBundledWordCount: () => words,
    readBundledWordSource: () => source,
  }));
  vi.doUnmock("../../tools/privacy/contact");
  if (contact !== undefined) {
    vi.doMock("../../tools/privacy/contact", async (importOriginal) => ({ ...(await importOriginal<object>()), PRIVACY_CONTACT: contact }));
  }
  for (const key of ENV_KEYS) vi.stubEnv(key, "");
  for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value);
  return (await import("../app.config.ts")).default;
}

afterEach(() => vi.unstubAllEnvs());

describe("app.config.ts", () => {
  it("프로필이 없으면 자리표시 식별자로도 열린다", async () => {
    const config = await load({});
    expect(config.ios?.bundleIdentifier).toBe("app.example.youngkk");
    expect(config.android?.package).toBe("app.example.youngkk");
    expect(config.extra).not.toHaveProperty("eas");
  });

  it("광고 식별자 권한은 막지 않고 저장소 권한은 막는다", async () => {
    const config = await load({});
    expect(config.android?.blockedPermissions).toContain("android.permission.READ_EXTERNAL_STORAGE");
    expect(config.android?.blockedPermissions).not.toContain("com.google.android.gms.permission.AD_ID");
  });

  it("광고 · 추적 플러그인은 늘 들어가고, 아이디를 안 주면 Google 시험용 아이디다 (뜻: 개발 빌드가 앱 아이디 없이 죽으면 잡힘)", async () => {
    const config = await load({});
    const plugins = pluginOptions(config.plugins);
    expect(plugins.get("react-native-google-mobile-ads")).toMatchObject({ iosAppId: GOOGLE_TEST_IDS.iosApp, androidAppId: GOOGLE_TEST_IDS.androidApp });
    expect(plugins.has("expo-tracking-transparency")).toBe(true);
    expect(config.extra?.ads).toEqual({
      ios: { appId: GOOGLE_TEST_IDS.iosApp, bannerId: GOOGLE_TEST_IDS.iosBanner },
      android: { appId: GOOGLE_TEST_IDS.androidApp, bannerId: GOOGLE_TEST_IDS.androidBanner },
    });
  });

  it("동의 전에는 측정을 미루고, 두 플러그인의 추적 문구가 같다 (뜻: 측정을 바로 시작하거나 문구가 갈리면 잡힘)", async () => {
    const plugins = pluginOptions((await load({})).plugins);
    expect(plugins.get("react-native-google-mobile-ads")).toMatchObject({ delayAppMeasurementInit: true, userTrackingUsageDescription: ADS_TRACKING_TEXT });
    expect(plugins.get("expo-tracking-transparency")).toEqual({ userTrackingPermission: ADS_TRACKING_TEXT });
  });

  it("SKAdNetwork 식별자는 Google 이 공개한 목록 전체다 (뜻: 하나만 넣거나 목록을 빠뜨리면 잡힘)", async () => {
    const plugins = pluginOptions((await load({})).plugins);
    expect(plugins.get("react-native-google-mobile-ads")).toMatchObject({ skAdNetworkItems: [...SKAD_NETWORK_ITEMS] });
    expect(SKAD_NETWORK_ITEMS).toHaveLength(50);
    expect(SKAD_NETWORK_ITEMS[0]).toBe("cstr6suwn9.skadnetwork");
    expect(new Set(SKAD_NETWORK_ITEMS).size).toBe(SKAD_NETWORK_ITEMS.length);
    for (const id of SKAD_NETWORK_ITEMS) expect(id).toMatch(/^[a-z0-9]{10}\.skadnetwork$/);
  });

  it("빌드 서버(EAS_BUILD=true)의 production 은 광고 아이디가 없으면 멈춘다 (뜻: 시험 광고로 스토어에 내면 잡힘)", async () => {
    await expect(load({ ...VALID, EAS_BUILD: "true", ADMOB_IOS_APP_ID: "", EXPO_PUBLIC_ADMOB_IOS_BANNER_ID: "" }, "privacy@example.com")).rejects.toThrow(/ADMOB_IOS_APP_ID[\s\S]*EXPO_PUBLIC_ADMOB_IOS_BANNER_ID/);
  });

  it("내 컴퓨터의 첫 설정 읽기(Expo 변수를 아직 안 합친 때)는 광고 아이디 둘이 다 비어 있으면 통과한다", async () => {
    const config = await load({ ...VALID, ADMOB_IOS_APP_ID: "", EXPO_PUBLIC_ADMOB_IOS_BANNER_ID: "" }, "privacy@example.com");
    expect(config.ios?.bundleIdentifier).toBe(VALID.APP_IDENTIFIER);
  });

  it("내 컴퓨터에서도 광고 아이디를 하나만 주거나 시험용을 주면 멈춘다", async () => {
    await expect(load({ ...VALID, EXPO_PUBLIC_ADMOB_IOS_BANNER_ID: "" }, "privacy@example.com")).rejects.toThrow(/EXPO_PUBLIC_ADMOB_IOS_BANNER_ID/);
    await expect(load({ ...VALID, ADMOB_IOS_APP_ID: GOOGLE_TEST_IDS.iosApp, EXPO_PUBLIC_ADMOB_IOS_BANNER_ID: GOOGLE_TEST_IDS.iosBanner }, "privacy@example.com")).rejects.toThrow(/ADMOB_IOS_APP_ID/);
  });

  it("안드로이드 클라우드 빌드는 안드로이드 광고 아이디를 본다", async () => {
    await expect(load({ ...VALID, EAS_BUILD: "true", EAS_BUILD_PLATFORM: "android" }, "privacy@example.com")).rejects.toThrow(/ADMOB_ANDROID_APP_ID/);
  });

  it("안드로이드 자동 백업을 끈다 (뜻: 기기에 둔 기록이 계정 백업으로 나가지 않는다)", async () => {
    const config = await load({});
    expect(config.android?.allowBackup).toBe(false);
  });

  it("식별자는 APP_IDENTIFIER 한 곳에서 두 OS 로 간다", async () => {
    const config = await load({ APP_IDENTIFIER: "kr.mynmal.app" });
    expect([config.ios?.bundleIdentifier, config.android?.package]).toEqual(["kr.mynmal.app", "kr.mynmal.app"]);
  });

  it("production 은 자리표시 값이면 모든 문제를 한 오류로 낸다", async () => {
    await expect(load({ EAS_BUILD_PROFILE: "production" })).rejects.toThrow(/APP_IDENTIFIER[\s\S]*EXPO_PUBLIC_WEB_URL[\s\S]*EAS_PROJECT_ID/);
  });

  it("eas.json 이 주는 APP_PROFILE 만 있어도 같은 검사를 한다 (로컬 평가 때 막는다)", async () => {
    await expect(load({ APP_PROFILE: "production" })).rejects.toThrow(/설정이 덜 끝났어요/);
  });

  it("production 은 다른 값이 다 맞아도 문의처가 자리표시면 멈춘다", async () => {
    await expect(load(VALID, "PRIVACY_CONTACT_PLACEHOLDER")).rejects.toThrow(/PRIVACY_CONTACT_PLACEHOLDER/);
  });

  it("production 은 다른 값이 다 맞아도 꾸러미 단어 파일이 없으면 멈춘다", async () => {
    await expect(load(VALID, "privacy@example.com", null)).rejects.toThrow(/npm run words/);
  });

  it("production 은 꾸러미 단어가 80개 미만이면 멈춘다", async () => {
    await expect(load(VALID, "privacy@example.com", 79)).rejects.toThrow(/79개/);
  });

  it("production 은 다른 값이 다 맞아도 꾸러미가 시험용 가짜 단어면 멈춘다", async () => {
    await expect(load(VALID, "privacy@example.com", 86, "fixture")).rejects.toThrow(/출처/);
  });

  it("production 은 출처가 적히지 않은 옛 꾸러미면 멈춘다", async () => {
    await expect(load(VALID, "privacy@example.com", 86, null)).rejects.toThrow(/출처/);
  });

  it("preview 는 가짜 단어 꾸러미로도 열린다", async () => {
    const config = await load({ ...VALID, EAS_BUILD_PROFILE: "preview" }, undefined, 12, "fixture");
    expect(config.name).toBe("모래");
  });

  it("preview 는 꾸러미 단어 파일이 없어도 열린다", async () => {
    const config = await load({ ...VALID, EAS_BUILD_PROFILE: "preview" }, undefined, null);
    expect(config.name).toBe("모래");
  });

  it("production 값이 맞으면 식별자 · 프로젝트 아이디 · 아이콘 · 암호화 신고가 들어간다", async () => {
    const config = await load(VALID, "privacy@example.com");
    expect(config.ios?.bundleIdentifier).toBe("kr.mynmal.app");
    expect(config.extra?.eas).toEqual({ projectId: VALID.EAS_PROJECT_ID });
    expect(config.icon).toBe("./assets/icon.png");
    expect(config.android?.adaptiveIcon?.foregroundImage).toBe("./assets/adaptive-icon.png");
    expect(config.ios?.config?.usesNonExemptEncryption).toBe(false);
    expect(config.ios?.supportsTablet).toBe(false);
  });

  it("iOS 사진 보관함은 쓰기(추가) 문구만 있고 읽기 문구는 없다 (뜻: 공유 창의 「이미지 저장」이 빠지거나, 사진을 읽는 권한을 더하면 잡힘)", async () => {
    const config = await load({});
    expect(config.ios?.infoPlist).toEqual({ NSPhotoLibraryAddUsageDescription: PHOTO_ADD_TEXT });
    expect(PHOTO_ADD_TEXT).toBe("공유 창에서 「이미지 저장」을 고르면 앱이 공유 카드 그림을 사진 보관함에 저장합니다.");
  });

  it("권한 창의 이유 문장은 한국어 · 영어로 나뉘고, 기본값은 한국어다 (뜻: 영어 기기에 한국어만 나오거나 두 언어의 키가 갈리면 잡힘)", async () => {
    const config = await load({});
    expect(config.locales).toEqual({
      ko: { ios: { NSUserTrackingUsageDescription: ADS_TRACKING_TEXT, NSPhotoLibraryAddUsageDescription: PHOTO_ADD_TEXT } },
      en: { ios: { NSUserTrackingUsageDescription: ADS_TRACKING_TEXT_EN, NSPhotoLibraryAddUsageDescription: PHOTO_ADD_TEXT_EN } },
    });
    expect(ADS_TRACKING_TEXT).toBe("앱이 광고 식별자를 사용하여 결과 화면의 배너에 맞춤형 광고를 보여 줍니다.");
    expect(ADS_TRACKING_TEXT_EN).toBe("The app uses your device's advertising identifier to show personalized ads in the banner on the results screen.");
    expect(PHOTO_ADD_TEXT_EN).toBe("When you choose Save Image in the share sheet, the app saves the share card image to your photo library.");
  });

  it.each([
    ["추적 · 한국어", () => ADS_TRACKING_TEXT],
    ["추적 · 영어", () => ADS_TRACKING_TEXT_EN],
    ["사진 · 한국어", () => PHOTO_ADD_TEXT],
    ["사진 · 영어", () => PHOTO_ADD_TEXT_EN],
  ])("이유 문장은 마침표로 끝나는 한 문장이다: %s (뜻: Apple 지침 5.1.1(ii) 참고 문서의 「간략하고 완전한 문장 하나」를 어기면 잡힘)", (_title, text) => {
    const value = text();
    expect(value.endsWith(".")).toBe(true);
    expect(value.slice(0, -1)).not.toMatch(/[.!?。]/);
  });
});
