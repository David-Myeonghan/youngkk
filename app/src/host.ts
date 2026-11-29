import { createNativeHost, type NativeHost } from "../../bridge/native-host";
import { BridgeError, isObj } from "../../bridge/protocol";
import type { ConsentOutcome } from "./adsConsent";
import { notifyHandler, type NotifyDeps } from "./notify";

export type HapticKind = "success" | "error";

export type ShareContent = { title?: string } & ({ message: string; url?: string } | { url: string });

export interface AdsDeps {
  consent(): Promise<ConsentOutcome>;
  show(nonPersonalized: boolean): boolean;
  hide(): void;
}

export interface HostDeps {
  appVersion: string;
  platform: string;
  dismissedAction: string;
  share(content: ShareContent): Promise<{ action: string }>;
  haptic(kind: HapticKind): Promise<void>;
  notify: NotifyDeps;
  ads?: AdsDeps;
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

function adsHandler(ads: AdsDeps) {
  let wanted = false;
  const apply = async (visible: boolean): Promise<boolean> => {
    if (!visible) {
      ads.hide();
      return false;
    }
    let outcome: ConsentOutcome;
    try {
      outcome = await ads.consent();
    } catch {
      outcome = { ok: false };
    }
    if (!wanted) return false;
    if (outcome.ok && ads.show(outcome.nonPersonalized)) return true;
    ads.hide();
    return false;
  };
  return {
    version: 1,
    async handle(payload: unknown) {
      const visible = isObj(payload) ? payload.visible : undefined;
      if (typeof visible !== "boolean") throw new BridgeError("BAD_REQUEST", "visible must be a boolean");
      wanted = visible;
      return { visible: await apply(visible) };
    },
  };
}

export function createAppHost(deps: HostDeps): NativeHost {
  return createNativeHost({
    appVersion: deps.appVersion,
    platform: deps.platform,
    handlers: {
      ...(deps.ads ? { ads: adsHandler(deps.ads) } : {}),
      notify: notifyHandler(deps.notify),
      share: {
        version: 1,
        async handle(payload) {
          const result = await deps.share(shareContent(payload, deps.platform));
          return { completed: result.action !== deps.dismissedAction };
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
