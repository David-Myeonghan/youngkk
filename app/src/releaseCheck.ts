import { PRIVACY_CONTACT_PLACEHOLDER, isPlaceholderContact } from "../../tools/privacy/contact.ts";
import { ADS_ENV, present, testIdsLeft, type AdsConfig, type AdsEnv, type AdsPlatform } from "./adsConfig.ts";
import { originOf } from "./navigation.ts";

export const PLACEHOLDER_IDENTIFIER = "app.example.youngkk";

/**
 * 스토어 빌드에 든 단어가 이보다 적으면 첫 실행이 연결 없이 몇 판 만에 같은 단어를 되풀이한다.
 * 실서버에 게시된 단어 수에 딱 맞추지 않고 조금 낮게 둔다. 딱 맞추면 단어 하나만 내려도 스토어 빌드가 막힌다.
 */
export const MIN_STORE_WORDS = 80;

export interface ReleaseInput {
  profile: string | undefined;
  /** 클라우드 빌드가 알려 주는 OS(EAS_BUILD_PLATFORM). 없으면 스토어 대상인 iOS 로 본다. */
  platform: string | undefined;
  /** 빌드 설정에 들어갈 광고 아이디(비운 자리는 Google 시험용). */
  ads: AdsConfig;
  identifier: string;
  webUrl: string | undefined;
  projectId: string | undefined;
  privacyContact: string;
  /** 꾸러미 단어 파일(app/assets/words.ko-KR.json)의 단어 수. 없거나 못 읽으면 null. */
  bundledWordCount: number | null;
  /** 꾸러미 단어 파일에 적힌 출처(받은 서버의 출처, 가짜 단어면 "fixture"). 적히지 않았거나 못 읽으면 null. */
  bundledWordSource: string | null;
  /** 광고 아이디 검사를 클라우드 빌드 서버로 미룰지(`adsCheckDeferred` 가 정한다). */
  adsDeferred: boolean;
}

const targetOf = (platform: string | undefined): AdsPlatform => (platform?.trim() === "android" ? "android" : "ios");

/**
 * 광고 아이디는 Expo 의 환경 변수(EAS 의 production 환경)에 둔다. `eas build` 는 내 컴퓨터에서 설정을 두 번 읽는데,
 * 첫 번째는 프로젝트 아이디를 얻으려고 프로필의 `env` 만으로 읽어서 그 변수들이 아직 없다
 * (eas-cli 27.11.0 `build/evaluateConfigWithEnvVarsAsync.js`). 그래서 내 컴퓨터에서 대상 OS 의 광고 아이디 둘이
 * 모두 비어 있으면 그 검사만 미룬다. 두 번째 읽기(서버 변수를 합친 것)와 클라우드 빌드 서버(`EAS_BUILD=true`)에서는
 * 미루지 않는다 — 아이디가 그때도 없으면 빌드 서버가 설정을 읽는 순간 멈춘다.
 */
export function adsCheckDeferred(env: AdsEnv, platform: string | undefined): boolean {
  // 서버 표시는 값이 무엇이든 비어 있지만 않으면 켜진 것으로 본다(eas-cli 도 같다). 틀려도 멈추는 쪽이다.
  if (present(env.EAS_BUILD) !== undefined) return false;
  const names = ADS_ENV[targetOf(platform)];
  return present(env[names.appId]) === undefined && present(env[names.bannerId]) === undefined;
}

export class ReleaseSettingsError extends Error {}

type Level = "none" | "preview" | "store";

const LEVELS: Record<string, Level> = { development: "none", preview: "preview" };

const levelOf = (profile: string | undefined): Level => {
  const name = profile?.trim() ?? "";
  if (name === "") return "none";
  return Object.hasOwn(LEVELS, name) ? LEVELS[name] : "store";
};

const IDENTIFIER = /^[a-z][a-z0-9]*(\.[a-z][a-z0-9]*)+$/;
const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;

export const isValidIdentifier = (id: string): boolean => IDENTIFIER.test(id);

function hostOf(origin: string): string {
  const authority = origin.slice(origin.indexOf("//") + 2);
  return authority.startsWith("[") ? authority : authority.replace(/:\d+$/, "");
}

function storeHostProblem(host: string): string | null {
  if (host === "localhost" || host.endsWith(".localhost")) return "localhost 는 폰에서 열리지 않아요";
  if (IPV4.test(host) || host.startsWith("[")) return "IP 주소는 쓰지 않아요";
  if (!host.includes(".")) return "도메인이 아니에요";
  if (host.endsWith(".workers.dev")) return "workers.dev 주소는 쓰지 않아요";
  return null;
}

// 앱이 실제로 여는 주소 해석(originOf)을 그대로 쓴다. 지킴과 앱이 다르게 읽으면 빌드는 되는데 앱이 켜지자마자 죽는다.
function urlProblems(raw: string | undefined, level: Level): string[] {
  const hint = "EXPO_PUBLIC_WEB_URL";
  const text = present(raw)?.trim();
  if (text === undefined) return [`${hint} 가 비어 있어요. 앱이 열 웹 주소(https://…)를 주세요.`];
  const origin = originOf(text);
  if (origin === null || !origin.startsWith("https://")) {
    return [`${hint} 는 https:// 로 시작하고 앱이 읽을 수 있는 주소여야 해요(영문 소문자 · 숫자 · - · . 만. 한글 도메인은 punycode xn-- 로). 받은 값: ${JSON.stringify(raw)}`];
  }
  if (level !== "store") return [];
  const why = storeHostProblem(hostOf(origin));
  if (why === null) return [];
  return [`${hint} 가 주인의 도메인이 아니에요(${why}). 설치된 앱 안의 주소는 바꿀 수 없으니 주인의 도메인을 쓰세요. 받은 값: ${JSON.stringify(raw)}`];
}

// 꾸러미는 스토어 웹 주소와 같은 출처에서 받은 단어여야 한다. 개수만 보면 시험용 가짜 단어나 다른 서버의 단어가 남은 꾸러미도 통과한다.
// origin 은 웹 주소 검사를 통과한 주소의 출처다. 주소가 틀렸으면 urlProblems 가 이미 알려 주므로 null 로 받아 출처를 견주지 않는다.
function bundledWordsProblem(count: number | null, source: string | null, origin: string | null): string | null {
  const make = `npm run words -w app -- --min ${MIN_STORE_WORDS}`;
  if (count === null) return `꾸러미 단어 파일(app/assets/words.ko-KR.json)이 없거나 읽을 수 없어요. \`${make}\` 로 만드세요.`;
  if (origin !== null && source !== origin) {
    const got = source === null ? "꾸러미 단어 파일에 출처(source)가 적혀 있지 않아요(출처를 적기 전에 만든 옛 파일)" : `꾸러미 단어 파일의 출처가 ${JSON.stringify(source)}예요`;
    return `${got}. 스토어 빌드는 EXPO_PUBLIC_WEB_URL 과 같은 출처(${origin})에서 받은 단어만 넣어요. 저장소 루트에서 \`EXPO_PUBLIC_WEB_URL=${origin} ${make}\` 로 다시 만드세요.`;
  }
  if (count < MIN_STORE_WORDS) return `꾸러미 단어가 ${count}개뿐이에요. 스토어 빌드는 ${MIN_STORE_WORDS}개 이상이어야 해요. 서버 단어를 늘린 뒤 \`${make}\` 를 다시 돌리세요.`;
  return null;
}

function identifierProblems(id: string, level: Level): string[] {
  if (id === PLACEHOLDER_IDENTIFIER) {
    return [`APP_IDENTIFIER 가 자리표시 값(${PLACEHOLDER_IDENTIFIER}) 그대로예요. 주인이 정한 식별자를 주세요.`];
  }
  if (level === "store" && !isValidIdentifier(id)) {
    return [`APP_IDENTIFIER 모양이 틀려요. 영문 소문자와 숫자로 된 마디를 점으로 이은 두 마디 이상(예: kr.mynmal.app)이어야 해요. 받은 값: ${JSON.stringify(id)}`];
  }
  return [];
}

// 스토어에 내는 것은 iOS 다. 안드로이드 아이디는 빌드가 안드로이드라고 할 때만 본다(iOS 빌드가 안드로이드 아이디를 요구하지 않게).
function adsProblems(ads: AdsConfig, platform: string | undefined): string[] {
  return testIdsLeft(ads, targetOf(platform)).map(
    (name) => `${name} 가 없거나 Google 시험용 아이디예요. 스토어 빌드는 AdMob 에서 만든 진짜 아이디로 만들어야 해요(시험 광고는 수익이 없고, 시험용 아이디로 낸 앱은 진짜 광고를 받지 못해요).`,
  );
}

/**
 * 빌드 설정에서 고칠 것을 모두 모은다. `app.config.ts` 가 설정을 읽을 때마다 부르므로, `eas build` 가 내 컴퓨터에서
 * 설정을 읽는 순간과 클라우드 빌드 서버에서 다시 읽는 순간 모두 여기서 멈춘다.
 *
 * - 프로필 없음 · `development`: 아무것도 보지 않는다(시뮬레이터 · Maestro 는 자리표시 식별자와 `http://localhost` 를 쓴다).
 * - `preview`: 식별자가 자리표시가 아닌지, 웹 주소가 앱이 읽을 수 있는 `https://` 주소인지.
 * - 그 밖의 이름(`production` 등, 스토어 빌드): 위 둘에 더해 식별자 모양, 웹 주소가 주인의 도메인인지
 *   (`localhost` · IP · 점 없는 이름 · `*.workers.dev` 가 아닌지), `EAS_PROJECT_ID`, 개인정보 문의처,
 *   꾸러미 단어가 `MIN_STORE_WORDS` 개 이상이고 웹 주소와 같은 출처에서 받은 것인지
 *   (파일은 빌드 전에 `npm run words -w app -- --min 80` 으로 만든다),
 *   대상 OS(기본 iOS, `EAS_BUILD_PLATFORM=android` 면 안드로이드)의 광고 아이디 둘이 Google 시험용 · 빈 값이 아닌지
 *   (내 컴퓨터에서 둘 다 비어 있으면 빌드 서버로 미룬다 — `adsCheckDeferred`).
 *
 * 광고 아이디의 모양이 틀린 것은 프로필과 상관없이 `resolveAdsConfig` 가 먼저 던진다.
 */
export function releaseProblems(input: ReleaseInput): string[] {
  const level = levelOf(input.profile);
  if (level === "none") return [];
  const urlFound = urlProblems(input.webUrl, level);
  const found = [...identifierProblems(input.identifier, level), ...urlFound];
  if (level === "store") {
    if (present(input.projectId) === undefined) found.push("EAS_PROJECT_ID 가 없어요. `eas init` 으로 만든 프로젝트 아이디를 주세요.");
    if (isPlaceholderContact(input.privacyContact)) {
      found.push(`개인정보 문의처가 자리표시(${PRIVACY_CONTACT_PLACEHOLDER}) 그대로예요. tools/privacy/contact.ts 를 고치고 npm run privacy 를 돌리세요.`);
    }
    const webOrigin = urlFound.length === 0 ? originOf(present(input.webUrl)?.trim() ?? "") : null;
    const words = bundledWordsProblem(input.bundledWordCount, input.bundledWordSource, webOrigin);
    if (words !== null) found.push(words);
    if (!input.adsDeferred) found.push(...adsProblems(input.ads, input.platform));
  }
  return found;
}

export function assertReleaseReady(input: ReleaseInput): void {
  const found = releaseProblems(input);
  if (found.length === 0) return;
  const name = input.profile?.trim() ?? "";
  const lines = found.map((text, i) => `${i + 1}. ${text}`);
  throw new ReleaseSettingsError(`빌드 프로필 ${JSON.stringify(name)} 의 설정이 덜 끝났어요. ${found.length}가지를 고치세요.\n${lines.join("\n")}`);
}
