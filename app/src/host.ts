import { createNativeHost, type NativeHost } from "../../bridge/native-host";
import { BridgeError, isObj } from "../../bridge/protocol";

export type HapticKind = "success" | "error";

export type ShareContent = { title?: string } & ({ message: string; url?: string } | { url: string });

export interface HostDeps {
  appVersion: string;
  platform: string;
  dismissedAction: string;
  share(content: ShareContent): Promise<{ action: string }>;
  haptic(kind: HapticKind): Promise<void>;
}

const HAPTIC_KINDS: readonly string[] = ["success", "error"];
const isHapticKind = (x: unknown): x is HapticKind => typeof x === "string" && HAPTIC_KINDS.includes(x);

const optionalText = (src: Record<string, unknown>, key: string): string | undefined => {
  const value = src[key];
  if (value === undefined) return undefined;
  if (typeof value !== "string") throw new BridgeError("BAD_REQUEST", `${key} must be a string`);
  return value === "" ? undefined : value;
};

/** 공유할 글 조각. 글과 주소 가운데 하나는 있어야 한다. */
export type SharePieces = { title?: string } & ({ text: string; url?: string } | { text?: undefined; url: string });

/**
 * 공유 창에 넘길 내용. Android 의 Share 는 url 을 따로 받지 않아 글 끝에 붙인다.
 * 웹이 브릿지로 부르는 공유와 앱 화면의 공유가 이 한 곳을 쓴다.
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
 * 늘 true 다(React Native 가 닫음을 알려 주지 않는다). 웹뷰의 공유와 결과 화면의 공유가 이 한 곳을 쓴다.
 */
export const shareCompleted = (action: string, dismissedAction: string): boolean => action !== dismissedAction;

function shareContent(payload: unknown, platform: string): ShareContent {
  if (!isObj(payload)) throw new BridgeError("BAD_REQUEST", "share payload must be an object");
  const title = optionalText(payload, "title");
  const text = optionalText(payload, "text");
  const url = optionalText(payload, "url");
  const head = title === undefined ? {} : { title };
  if (text !== undefined) return shareContentFor({ ...head, text, ...(url === undefined ? {} : { url }) }, platform);
  if (url === undefined) throw new BridgeError("BAD_REQUEST", "share needs text or url");
  return shareContentFor({ ...head, url }, platform);
}

/**
 * 「단어 이야기」 웹뷰가 부를 수 있는 기능: 공유 · 진동(그 페이지가 지금 부르는 것은 공유하기 버튼뿐이다).
 * 알림 · 광고는 앱 화면이 기기 모듈을 직접 불러 다루므로 브릿지에 싣지 않는다.
 */
export function createAppHost(deps: HostDeps): NativeHost {
  return createNativeHost({
    appVersion: deps.appVersion,
    platform: deps.platform,
    handlers: {
      share: {
        version: 1,
        async handle(payload) {
          const result = await deps.share(shareContent(payload, deps.platform));
          return { completed: shareCompleted(result.action, deps.dismissedAction) };
        },
      },
      haptics: {
        version: 1,
        async handle(payload) {
          const kind = isObj(payload) ? payload.kind : undefined;
          if (!isHapticKind(kind)) throw new BridgeError("BAD_REQUEST", "unknown haptics kind");
          await deps.haptic(kind);
          return undefined;
        },
      },
    },
  });
}
