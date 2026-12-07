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
