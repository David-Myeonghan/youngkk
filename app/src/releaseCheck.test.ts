import { describe, expect, it } from "vitest";
import { PRIVACY_CONTACT_PLACEHOLDER } from "../../tools/privacy/contact";
import { ADS_ENV, GOOGLE_TEST_IDS, resolveAdsConfig } from "./adsConfig";
import { parseWebUrl } from "./config";
import { originOf } from "./navigation";
import {
  MIN_STORE_WORDS,
  PLACEHOLDER_IDENTIFIER,
  ReleaseSettingsError,
  adsCheckDeferred,
  assertReleaseReady,
  isValidIdentifier,
  releaseProblems,
  type ReleaseInput,
} from "./releaseCheck";

// 주인이 AdMob 에서 만든 아이디 모양(시험용 게시자가 아님).
const OWN_ADS = resolveAdsConfig({
  [ADS_ENV.ios.appId]: "ca-app-pub-1111111111111111~2222222222",
  [ADS_ENV.ios.bannerId]: "ca-app-pub-1111111111111111/3333333333",
  [ADS_ENV.android.appId]: "ca-app-pub-1111111111111111~4444444444",
  [ADS_ENV.android.bannerId]: "ca-app-pub-1111111111111111/5555555555",
});
const SAMPLE_ADS = resolveAdsConfig({});

const valid: ReleaseInput = {
  profile: "production",
  platform: undefined,
  ads: OWN_ADS,
  identifier: "kr.mynmal.app",
  webUrl: "https://quiz.example.com",
  projectId: "11111111-2222-3333-4444-555555555555",
  privacyContact: "privacy@example.com",
  bundledWordCount: 100,
  bundledWordSource: "https://quiz.example.com",
  adsDeferred: false,
};

const problems = (patch: Partial<ReleaseInput>) => releaseProblems({ ...valid, ...patch });
// 웹 주소만 바꿔 보는 시험: 꾸러미는 그 주소의 출처에서 받은 것으로 둔다(출처 검사는 아래 「꾸러미 단어의 출처」가 본다).
const withUrl = (webUrl: string) => problems({ webUrl, bundledWordSource: originOf(webUrl) });

describe("production: 한 규칙씩", () => {
  it("값이 다 맞으면 문제가 없다", () => {
    expect(releaseProblems(valid)).toEqual([]);
  });

  it("자리표시 식별자는 막는다 (자리표시 비교를 지우면 빨개진다)", () => {
    const found = problems({ identifier: PLACEHOLDER_IDENTIFIER });
    expect(found).toHaveLength(1);
    expect(found[0]).toContain("자리표시");
  });

  it.each(["Kr.Mynmal.App", "kr.my_nmal.app", "mynmal", "kr..app", "kr.1app.x", "kr.my-nmal.app", " kr.app", ""])(
    "식별자 모양이 틀리면 막는다: %j",
    (identifier) => {
      expect(problems({ identifier })).toHaveLength(1);
    },
  );

  it.each([undefined, "", "   "])("웹 주소가 없으면 막는다: %j", (webUrl) => {
    expect(problems({ webUrl })).toHaveLength(1);
  });

  it.each([
    "http://quiz.example.com",
    "https://localhost",
    "https://localhost:8787",
    "https://192.168.0.2",
    "https://[::1]",
    "https://x.workers.dev:8443",
    "https://x.workers.dev",
    "https://youngkk.my-account.workers.dev/",
    "https://intranet",
    "quiz.example.com",
  ])("스토어 빌드가 가리키면 안 되는 주소: %s", (webUrl) => {
    expect(problems({ webUrl })).toHaveLength(1);
  });

  it.each(["https://뭔말이야.kr", "https:/quiz.example.com", "https://my_quiz.example.com", "https://x.workers.dev."])(
    "앱이 못 읽거나(originOf 가 null) 끝 점으로 빠져나가는 주소도 막는다: %s",
    (webUrl) => {
      expect(problems({ webUrl })).toHaveLength(1);
    },
  );

  it.each(["https://뭔말이야.kr", "https:/quiz.example.com", "https://my_quiz.example.com"])("preview 도 앱이 못 읽는 주소는 막는다: %s", (webUrl) => {
    expect(releaseProblems({ ...valid, profile: "preview", webUrl })).toHaveLength(1);
  });

  it("guard 가 통과시킨 주소는 앱의 parseWebUrl 이 던지지 않는다 (둘이 어긋나면 빨개진다)", () => {
    for (const webUrl of ["https://quiz.example.com", "https://quiz.example.com/", "https://a.b.co.kr:8443", "https://workers.dev.example.com"]) {
      expect(withUrl(webUrl)).toEqual([]);
      expect(() => parseWebUrl(webUrl)).not.toThrow();
    }
  });

  it.each(["https://quiz.example.com", "https://quiz.example.com/", "https://a.b.co.kr:8443"])("받는 주소: %s", (webUrl) => {
    expect(withUrl(webUrl)).toEqual([]);
  });

  it("workers.dev 로 끝나지만 다른 주소는 막지 않는다 (끝 일치 대신 포함 검사를 쓰면 빨개진다)", () => {
    expect(withUrl("https://workers.dev.example.com")).toEqual([]);
  });

  it.each([undefined, "", "  "])("EAS 프로젝트 아이디가 없으면 막는다: %j", (projectId) => {
    expect(problems({ projectId })).toHaveLength(1);
  });

  it.each([PRIVACY_CONTACT_PLACEHOLDER, "", "  "])("개인정보 문의처가 자리표시이거나 비면 막는다: %j", (privacyContact) => {
    expect(problems({ privacyContact })).toHaveLength(1);
  });

  it("실제로 보이는 문의처는 막지 않는다 (저장소의 현재 값과 무관)", () => {
    expect(problems({ privacyContact: "privacy@example.com" })).toEqual([]);
    expect(problems({ privacyContact: "https://example.com/contact" })).toEqual([]);
  });
});

describe("production: 꾸러미 단어", () => {
  it(`스토어 빌드는 꾸러미 단어가 ${MIN_STORE_WORDS}개 이상이어야 한다`, () => {
    expect(MIN_STORE_WORDS).toBe(80);
    expect(problems({ bundledWordCount: 80 })).toEqual([]);
    expect(problems({ bundledWordCount: 86 })).toEqual([]);
    expect(problems({ bundledWordCount: 250 })).toEqual([]);
  });

  it("79개면 막고 몇 개인지 · 기준 80 을 알려 준다 (경계를 > 로 바꾸면 빨개진다)", () => {
    const found = problems({ bundledWordCount: 79 });
    expect(found).toHaveLength(1);
    expect(found[0]).toContain("79개");
    expect(found[0]).toContain("80개 이상");
    expect(found[0]).toContain("--min 80");
  });

  it("파일이 없거나 못 읽으면(null) 막고 만드는 명령을 알려 준다", () => {
    const found = problems({ bundledWordCount: null });
    expect(found).toHaveLength(1);
    expect(found[0]).toContain("app/assets/words.ko-KR.json");
    expect(found[0]).toContain("npm run words -w app");
  });

  it("0개도 막는다", () => {
    expect(problems({ bundledWordCount: 0 })).toHaveLength(1);
  });

  it.each(["preview", "development", undefined])("프로필 %j 은 단어 수로 막지 않는다 (시험용 가짜 단어로 빌드한다)", (profile) => {
    expect(releaseProblems({ ...valid, profile, bundledWordCount: null })).toEqual([]);
    expect(releaseProblems({ ...valid, profile, bundledWordCount: 12 })).toEqual([]);
  });

  it("알 수 없는 프로필도 스토어 기준으로 단어 수를 본다", () => {
    expect(releaseProblems({ ...valid, profile: "staging", bundledWordCount: 12 })).toHaveLength(1);
  });
});

describe("production: 광고 아이디", () => {
  it("iOS 앱 · 배너 아이디가 없으면(시험용으로 남으면) 둘 다 막고 어느 변수인지 알려 준다 (뜻: 시험용 아이디로 스토어에 내면 잡힘)", () => {
    const found = problems({ ads: SAMPLE_ADS });
    expect(found).toHaveLength(2);
    expect(found[0]).toContain(ADS_ENV.ios.appId);
    expect(found[1]).toContain(ADS_ENV.ios.bannerId);
  });

  it("Google 시험용 아이디를 직접 줘도 막는다 (뜻: 없을 때만 보면 잡힘)", () => {
    const ads = resolveAdsConfig({ [ADS_ENV.ios.appId]: "ca-app-pub-1111111111111111~2222222222", [ADS_ENV.ios.bannerId]: GOOGLE_TEST_IDS.iosBanner });
    const found = problems({ ads });
    expect(found).toHaveLength(1);
    expect(found[0]).toContain(ADS_ENV.ios.bannerId);
  });

  it("스토어 대상은 iOS 다: 안드로이드 아이디가 없어도 막지 않는다 (뜻: iOS 빌드가 안드로이드 아이디를 요구하면 잡힘)", () => {
    const iosOnly = resolveAdsConfig({
      [ADS_ENV.ios.appId]: "ca-app-pub-1111111111111111~2222222222",
      [ADS_ENV.ios.bannerId]: "ca-app-pub-1111111111111111/3333333333",
    });
    expect(problems({ ads: iosOnly })).toEqual([]);
    expect(problems({ ads: iosOnly, platform: "ios" })).toEqual([]);
  });

  it("빌드가 안드로이드라고 하면 안드로이드 아이디를 본다 (뜻: 안드로이드 스토어 빌드가 시험 광고로 나가면 잡힘)", () => {
    const iosOnly = resolveAdsConfig({
      [ADS_ENV.ios.appId]: "ca-app-pub-1111111111111111~2222222222",
      [ADS_ENV.ios.bannerId]: "ca-app-pub-1111111111111111/3333333333",
    });
    const found = problems({ ads: iosOnly, platform: "android" });
    expect(found).toHaveLength(2);
    expect(found.join("\n")).toContain(ADS_ENV.android.appId);
    expect(problems({ ads: OWN_ADS, platform: "android" })).toEqual([]);
  });

  it.each(["preview", "development", undefined])("프로필 %j 은 시험용 아이디를 막지 않는다 (시험 광고로 돌려 본다)", (profile) => {
    expect(releaseProblems({ ...valid, profile, ads: SAMPLE_ADS })).toEqual([]);
  });
});

describe("production: 꾸러미 단어의 출처", () => {
  it("스토어 웹 주소와 같은 출처에서 받은 꾸러미는 통과한다 (주소에 경로가 붙어도 출처로 견준다)", () => {
    expect(problems({ bundledWordSource: "https://quiz.example.com" })).toEqual([]);
    expect(problems({ webUrl: "https://quiz.example.com/some/path", bundledWordSource: "https://quiz.example.com" })).toEqual([]);
  });

  it("시험용 가짜 단어(--fixture)로 만든 꾸러미는 막고, 다시 만드는 명령과 필요한 출처를 알려 준다", () => {
    const found = problems({ bundledWordSource: "fixture" });
    expect(found).toHaveLength(1);
    expect(found[0]).toContain('"fixture"');
    expect(found[0]).toContain("https://quiz.example.com");
    expect(found[0]).toContain(`EXPO_PUBLIC_WEB_URL=https://quiz.example.com npm run words -w app -- --min ${MIN_STORE_WORDS}`);
  });

  it("다른 서버에서 받은 꾸러미는 막는다", () => {
    const found = problems({ bundledWordSource: "https://staging.example.com" });
    expect(found).toHaveLength(1);
    expect(found[0]).toContain("https://staging.example.com");
  });

  it("출처가 적히지 않은 옛 꾸러미는 막는다", () => {
    const found = problems({ bundledWordSource: null });
    expect(found).toHaveLength(1);
    expect(found[0]).toContain("출처");
    expect(found[0]).toContain("npm run words -w app");
  });

  it("개수가 모자란 가짜 단어 꾸러미도 한 줄이다 (출처를 먼저 알려 준다)", () => {
    const found = problems({ bundledWordSource: "fixture", bundledWordCount: 12 });
    expect(found).toHaveLength(1);
    expect(found[0]).toContain('"fixture"');
  });

  it.each(["preview", "development", undefined])("프로필 %j 은 출처를 보지 않는다 (시뮬레이터는 가짜 단어 · localhost 꾸러미를 쓴다)", (profile) => {
    for (const bundledWordSource of ["fixture", "http://localhost:4183", null]) {
      expect(releaseProblems({ ...valid, profile, bundledWordSource })).toEqual([]);
    }
  });
});

describe("production: 문제를 한꺼번에 보고한다", () => {
  const all: ReleaseInput = {
    profile: "production",
    platform: undefined,
    ads: SAMPLE_ADS,
    identifier: PLACEHOLDER_IDENTIFIER,
    webUrl: "https://x.workers.dev",
    projectId: undefined,
    privacyContact: PRIVACY_CONTACT_PLACEHOLDER,
    bundledWordCount: null,
    bundledWordSource: null,
    adsDeferred: false,
  };

  it("일곱 가지를 모두 센다 (첫 문제에서 멈추면 빨개진다)", () => {
    expect(releaseProblems(all)).toHaveLength(7);
  });

  it("오류 하나에 번호 붙은 문제가 전부 들어 있다", () => {
    let thrown: unknown;
    try {
      assertReleaseReady(all);
    } catch (e) {
      thrown = e;
    }
    expect(thrown).toBeInstanceOf(ReleaseSettingsError);
    const message = (thrown as Error).message;
    for (const n of ["1.", "2.", "3.", "4.", "5.", "6.", "7."]) expect(message).toContain(n);
    expect(message).toContain("APP_IDENTIFIER");
    expect(message).toContain("EXPO_PUBLIC_WEB_URL");
    expect(message).toContain("EAS_PROJECT_ID");
    expect(message).toContain("tools/privacy/contact.ts");
    expect(message).toContain("npm run words");
    expect(message).toContain(ADS_ENV.ios.appId);
  });

  it("문제가 없으면 던지지 않는다", () => {
    expect(() => assertReleaseReady(valid)).not.toThrow();
  });
});

describe("프로필별 차이", () => {
  const placeholders: ReleaseInput = {
    profile: undefined,
    platform: undefined,
    ads: SAMPLE_ADS,
    identifier: PLACEHOLDER_IDENTIFIER,
    webUrl: undefined,
    projectId: undefined,
    privacyContact: PRIVACY_CONTACT_PLACEHOLDER,
    bundledWordCount: null,
    bundledWordSource: null,
    adsDeferred: false,
  };

  it.each([undefined, "", "development"])("프로필 %j 은 검사하지 않는다", (profile) => {
    expect(releaseProblems({ ...placeholders, profile })).toEqual([]);
  });

  it("preview: 자리표시 식별자는 막는다", () => {
    expect(releaseProblems({ ...valid, profile: "preview", identifier: PLACEHOLDER_IDENTIFIER })).toHaveLength(1);
  });

  it.each([undefined, "", "http://quiz.example.com"])("preview: https 가 아니면 막는다: %j", (webUrl) => {
    expect(releaseProblems({ ...valid, profile: "preview", webUrl })).toHaveLength(1);
  });

  it("preview: workers.dev · 프로젝트 아이디 없음 · 자리표시 문의처는 허용한다", () => {
    expect(
      releaseProblems({
        profile: "preview",
        platform: undefined,
        ads: SAMPLE_ADS,
        identifier: "kr.mynmal.app",
        webUrl: "https://youngkk.me.workers.dev",
        projectId: undefined,
        privacyContact: PRIVACY_CONTACT_PLACEHOLDER,
        bundledWordCount: null,
        bundledWordSource: null,
        adsDeferred: false,
      }),
    ).toEqual([]);
  });

  it("알 수 없는 프로필 이름은 스토어 기준으로 본다 (조용히 풀리면 빨개진다)", () => {
    expect(releaseProblems({ ...placeholders, profile: "staging" }).length).toBeGreaterThan(0);
  });
});

describe("isValidIdentifier", () => {
  it.each(["kr.mynmal.app", "a.b", "com.example.app2"])("맞다: %s", (id) => expect(isValidIdentifier(id)).toBe(true));
  it.each(["App.example", "a_b.c", "single", "a.b-c", "a.1b", "a.b.", ".a.b"])("틀리다: %s", (id) => expect(isValidIdentifier(id)).toBe(false));
});

describe("광고 아이디 검사를 빌드 서버로 미루기 (eas build 가 Expo 변수 없이 설정을 먼저 읽는다)", () => {
  const ios = { appId: ADS_ENV.ios.appId, bannerId: ADS_ENV.ios.bannerId };

  it("내 컴퓨터에서 대상 OS 의 아이디가 둘 다 비면 미룬다", () => {
    expect(adsCheckDeferred({}, undefined)).toBe(true);
    expect(adsCheckDeferred({ [ios.appId]: " ", [ios.bannerId]: "" }, undefined)).toBe(true);
  });

  it("빌드 서버(EAS_BUILD 가 비어 있지 않음)에서는 미루지 않는다", () => {
    expect(adsCheckDeferred({ EAS_BUILD: "true" }, undefined)).toBe(false);
    expect(adsCheckDeferred({ EAS_BUILD: "1" }, undefined)).toBe(false);
    expect(adsCheckDeferred({ EAS_BUILD: " " }, undefined)).toBe(true);
  });

  it("하나라도 주면 미루지 않는다 (반만 넣은 것은 바로 잡는다)", () => {
    expect(adsCheckDeferred({ [ios.appId]: "ca-app-pub-1111111111111111~2222222222" }, undefined)).toBe(false);
    expect(adsCheckDeferred({ [ios.bannerId]: GOOGLE_TEST_IDS.iosBanner }, undefined)).toBe(false);
  });

  it("안드로이드 빌드는 안드로이드 아이디를 본다", () => {
    expect(adsCheckDeferred({ [ios.appId]: "x", [ios.bannerId]: "y" }, "android")).toBe(true);
    expect(adsCheckDeferred({ [ADS_ENV.android.appId]: "x" }, "android")).toBe(false);
  });

  it("미루면 광고 줄만 빠지고 다른 검사는 그대로다", () => {
    expect(problems({ ads: SAMPLE_ADS, adsDeferred: true })).toEqual([]);
    expect(problems({ ads: SAMPLE_ADS, adsDeferred: true, projectId: undefined })).toHaveLength(1);
    expect(problems({ ads: SAMPLE_ADS, adsDeferred: false }).length).toBeGreaterThan(0);
  });
});
