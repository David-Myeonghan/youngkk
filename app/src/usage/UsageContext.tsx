import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { AppState } from "react-native";
import type { UsageConsent } from "../consent/usage";
import type { Usage } from "./telemetry";

interface UsageView {
  consent: UsageConsent;
  setConsent(value: "granted" | "denied"): void;
  track: Usage["track"];
  trackRound: Usage["trackRound"];
  /** 광고의 추적 허용 창이 끝났는지(답했거나 물을 수 없다). 동의 카드는 그 뒤에만 보인다. */
  trackingPromptSettled: boolean;
}

const Context = createContext<UsageView | null>(null);

/**
 * 사용 기록 한 벌을 화면들에 나눠 준다. 동의 값은 화면이 다시 그려지도록 상태로도 든다.
 * 앱을 켤 때(콜드 스타트) app_open 을 한 번 부르고(동의 전이면 아무 일도 없다), 앱이 뒤로 가면 웹이 페이지를 가릴 때처럼 쌓인 것을 바로 보낸다.
 * 뒤에서 돌아올 때는 아무것도 하지 않는다: 공용 보내기의 resume 은 sendBeacon 길에만 쓰이고 앱에는 그 길이 없다.
 */
export function UsageProvider(props: { usage: Usage; trackingPromptSettled: boolean; children: ReactNode }) {
  const { usage, trackingPromptSettled, children } = props;
  const [consent, setConsentState] = useState(() => usage.consent());

  useEffect(() => {
    usage.track("app_open", { fromShare: false });
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active") usage.leave();
    });
    return () => subscription.remove();
  }, [usage]);

  const value = useMemo<UsageView>(
    () => ({
      consent,
      setConsent: (next) => {
        usage.setConsent(next);
        setConsentState(usage.consent());
      },
      track: (name, eventProps) => usage.track(name, eventProps),
      trackRound: (roundStartedAt, name, eventProps) => usage.trackRound(roundStartedAt, name, eventProps),
      trackingPromptSettled,
    }),
    [consent, usage, trackingPromptSettled],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useUsage(): UsageView {
  const usage = useContext(Context);
  if (usage === null) throw new Error("UsageProvider 밖에서 useUsage 를 불렀어요.");
  return usage;
}
