/**
 * iOS 사진 보관함 쓰기(추가) 권한 문구(NSPhotoLibraryAddUsageDescription). 공유 카드(결과 · 단어)를 공유 창에서 「이미지 저장」하려면 이 문구가 있어야 한다:
 * 없으면 공유 창에 그 칸이 아예 나오지 않았다(2026-12-08 yk-agent 시뮬레이터). 앱은 사진을 읽지 않으므로 읽기 문구는 넣지 않는다.
 */
export const PHOTO_ADD_TEXT = "공유 창에서 「이미지 저장」을 고르면 앱이 공유 카드 그림을 사진 보관함에 저장합니다.";
/** 같은 문장의 영어. 기기 언어가 한국어가 아니면 이것이 보인다(app.config.ts 의 locales). */
export const PHOTO_ADD_TEXT_EN = "When you choose Save Image in the share sheet, the app saves the share card image to your photo library.";

/** 기기 공유 창(React Native 의 Share.share)이 받는 내용. */
export type ShareContent = { title?: string } & ({ message: string; url?: string } | { url: string });

/** 공유할 글 조각. 글과 주소 가운데 하나는 있어야 한다. */
export type SharePieces = { title?: string } & ({ text: string; url?: string } | { text?: undefined; url: string });

/**
 * 공유 창에 넘길 내용. Android 의 Share 는 url 을 따로 받지 않아 글 끝에 붙인다.
 * 결과 화면의 공유와 단어 화면의 공유가 이 한 곳을 쓴다.
 */
export function shareContentFor(pieces: SharePieces, platform: string): ShareContent {
  const head = pieces.title === undefined ? {} : { title: pieces.title };
  if (pieces.text === undefined) return platform === "android" ? { ...head, message: pieces.url } : { ...head, url: pieces.url };
  const { text, url } = pieces;
  if (platform === "android") return { ...head, message: url === undefined ? text : `${text} ${url}` };
  return { ...head, message: text, ...(url === undefined ? {} : { url }) };
}

/**
 * 공유 창의 결과가 「보냈다」인지. iOS 는 닫으면 dismissedAction 을 준다. Android 는 닫아도 sharedAction 만 와서
 * 늘 true 다(React Native 가 닫음을 알려 주지 않는다).
 */
export const shareCompleted = (action: string, dismissedAction: string): boolean => action !== dismissedAction;

/** 찍은 파일 경로를 공유 창이 받는 주소로. iOS 의 react-native-view-shot 은 `/…` 경로를, Android 는 `file://…` 주소를 준다. */
export const fileUrl = (path: string): string => (/^[a-z][a-z0-9+.-]*:/i.test(path) ? path : `file://${path}`);

/**
 * 그림 카드와 함께 넘길 내용(iOS). 공유 창의 url 자리를 그림 파일이 쓰므로, 웹 주소는 글 끝에 붙여 받는 쪽 앱이 그림만 받아도
 * 주소가 글에 남게 한다.
 */
export function cardShareContent(pieces: SharePieces, imageUrl: string): ShareContent {
  const head = pieces.title === undefined ? {} : { title: pieces.title };
  const message = [pieces.text, pieces.url].filter((part): part is string => part !== undefined).join(" ");
  return { ...head, message, url: imageUrl };
}

/** 누른 뒤 그림을 기다리는 상한. 넘으면 글만 공유한다(버튼이 오래 멈춰 보이지 않게). */
export const CAPTURE_TIMEOUT_MS = 3000;

/** 기기 공유 창과 플랫폼. native/share.ts 가 한 번만 만들어 단어 공유와 결과 공유가 같이 쓴다(둘 다 shareWithCard). */
export interface ShareEnv {
  platform: string;
  /** 기기 공유 창(React Native 의 Share.share). */
  open: (content: ShareContent) => Promise<{ action: string }>;
  dismissedAction: string;
  /** 다 쓴 찍은 파일을 지운다. */
  release?: (path: string) => void;
}

/** 공유 창을 연다. 열렸으면 shareCompleted 로 판정하고, 거절되거나 던지면 opened: false · completed: false. 던지지 않는다. */
function openSheet(content: ShareContent, env: ShareEnv): Promise<{ opened: boolean; completed: boolean }> {
  return Promise.resolve()
    .then(() => env.open(content))
    .then(
      (result) => ({ opened: true, completed: shareCompleted(result.action, env.dismissedAction) }),
      () => ({ opened: false, completed: false }),
    );
}

/**
 * 글과 주소만 공유한다(shareContentFor 의 플랫폼 모양). 카드 그림을 못 만들었을 때와 Android 에서 shareWithCard 가 이 길로 간다.
 * completed 는 shareCompleted 의 판정(Android 는 닫아도 true)이고, 창을 못 열면 false 다. 던지지 않는다.
 */
export async function shareText(pieces: SharePieces, env: ShareEnv): Promise<{ completed: boolean }> {
  const { completed } = await openSheet(shareContentFor(pieces, env.platform), env);
  return { completed };
}

/**
 * 카드 그림(결과 카드 · 단어 카드)과 글을 공유한다. 그림을 못 만들면(null · 던짐 · 시간 넘김) 지금처럼 글만 공유한다(shareText). 그림을 넣은 창이
 * 열리지 못하면 글만으로 한 번 더 연다. 어느 길이든 던지지 않고 끝나므로 버튼이 눌린 채 남지 않는다.
 * Android 의 Share 는 파일을 받지 않아(글과 제목만) 찍지 않고 글만 공유한다.
 */
export async function shareWithCard(
  capture: () => Promise<string | null>,
  pieces: SharePieces,
  env: ShareEnv,
): Promise<{ completed: boolean; withImage: boolean }> {
  const release = (path: string | null) => {
    if (path !== null) env.release?.(path);
  };
  const textOnly = async () => ({ ...(await shareText(pieces, env)), withImage: false });

  if (env.platform !== "ios") return textOnly();

  const path = await captureWithin(capture, CAPTURE_TIMEOUT_MS, release);
  if (path === null) return textOnly();
  const withImage = await openSheet(cardShareContent(pieces, fileUrl(path)), env);
  release(path);
  return withImage.opened ? { completed: withImage.completed, withImage: true } : textOnly();
}

/** capture 가 ms 안에 준 경로. 못 주거나 던지면 null. 시간이 지난 뒤에 온 파일은 late 로 넘겨 지우게 한다. */
function captureWithin(capture: () => Promise<string | null>, ms: number, late: (path: string | null) => void): Promise<string | null> {
  return new Promise((resolve) => {
    let done = false;
    const timer = setTimeout(() => {
      done = true;
      resolve(null);
    }, ms);
    const settle = (path: string | null) => {
      if (done) {
        late(path);
        return;
      }
      done = true;
      clearTimeout(timer);
      resolve(path);
    };
    try {
      capture().then(settle, () => settle(null));
    } catch {
      settle(null);
    }
  });
}
