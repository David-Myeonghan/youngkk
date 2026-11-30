import type { ConsentGate, ConsentOutcome } from "../adsConsent";
import { createSignal } from "./signal";

export interface AdsLaunch {
  /** 이번 실행의 동의 결과. 결과 화면의 배너가 이것을 보고 광고를 요청할지, 맞춤 아닌 광고만 요청할지 정한다. */
  ready(): Promise<ConsentOutcome>;
  /** 추적 허용 창에 답했거나 물을 수 없다고 정해지면 풀린다. 사용 기록 카드는 그 뒤에만 보인다. */
  trackingAnswered(): Promise<void>;
}

/**
 * 앱을 켤 때 광고 쪽 순서를 한 번 돈다: 홈이 한 번 뜬 뒤 동의 정보 → (iOS) 추적 허용 창 → 광고 SDK 초기화.
 * 홈 앞에서 돌리지 않는 것은 추적 허용 창이 빈 화면이나 스플래시 위가 아니라 앱의 첫 화면 위에 떠야 해서다.
 * 결과 화면까지 미루지 않는 것은 심사관이 광고를 보기 전에 그 창을 봐야 해서다.
 */
export function createAdsLaunch(deps: { gate: ConsentGate; whenHomeShown: Promise<void> }): AdsLaunch {
  const tracking = createSignal();
  // 동의 흐름이 신호 없이 끝나도 카드가 영영 막히지 않게, 흐름이 끝나면 신호를 한 번 더 울린다(두 번째는 아무 일도 없다).
  const outcome = deps.whenHomeShown.then(() => deps.gate(tracking.fire)).finally(tracking.fire);
  return { ready: () => outcome, trackingAnswered: () => tracking.done };
}

/** 앱이 앞에 있는지 알려 주는 곳(React Native 의 AppState 를 이 모양으로 잇는다). */
export interface AppActivity {
  /** 아직 모르면 null · undefined 일 수 있다(React Native 의 AppState.currentState). 그때는 바뀌기를 기다린다. */
  current(): string | null | undefined;
  onChange(listener: (state: string) => void): () => void;
}

/**
 * 앱이 앞에 올 때까지 기다린다. iOS 는 앱 상태가 active 가 아니면 추적 허용 창을 띄우지 않고 답 없이 끝낸다.
 */
export function waitUntilActive(activity: AppActivity): Promise<void> {
  if (activity.current() === "active") return Promise.resolve();
  return new Promise((resolve) => {
    const stop = activity.onChange((state) => {
      if (state !== "active") return;
      stop();
      resolve();
    });
  });
}
