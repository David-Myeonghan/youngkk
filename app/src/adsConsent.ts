import { createSignal } from "./ads/signal";

export type ConsentOutcome = { ok: true; nonPersonalized: boolean } | { ok: false };

export type TrackingAnswer = "granted" | "denied" | "not-asked";

export interface ConsentFacts {
  canRequestAds: boolean;
  gdprApplies: boolean;
  /** TCF 목적 1(기기에 정보를 저장하거나 읽기)에 동의했는지. GDPR 대상이 아니면 의미가 없다. */
  purposeOneConsented: boolean;
  selectedPersonalised: boolean;
}

export interface ConsentDeps {
  gather(): Promise<ConsentFacts>;
  requestTracking?(): Promise<boolean>;
  initialize(): Promise<void>;
}

/**
 * 동의 흐름 한 번. onTrackingSettled 는 추적 허용 창에 답했거나 물을 수 없다고 정해진 순간에 한 번 불린다.
 * 사용 기록 카드가 이 신호를 기다린다. 광고 SDK 초기화(최대 30초)는 기다리지 않는다.
 */
export type ConsentGate = (onTrackingSettled: () => void) => Promise<ConsentOutcome>;

export function decidePersonalization(input: {
  gdprApplies: boolean;
  selectedPersonalised: boolean;
  tracking: TrackingAnswer;
}): boolean {
  const consentBlocks = input.gdprApplies && !input.selectedPersonalised;
  return consentBlocks || input.tracking === "denied";
}

// 라이브러리 문서의 순서 예시가 GDPR 대상이면서 목적 1 에 동의하지 않은 사람에게는 추적 창을 띄우지 않는다.
// 이미 광고 식별자 저장을 거절한 사람에게 같은 것을 또 묻지 않으려는 것이다.
const mayAskTracking = (facts: ConsentFacts): boolean => !facts.gdprApplies || facts.purposeOneConsented;

async function askTracking(request: ConsentDeps["requestTracking"]): Promise<TrackingAnswer> {
  if (!request) return "not-asked";
  try {
    return (await request()) ? "granted" : "denied";
  } catch {
    return "denied";
  }
}

async function run(deps: ConsentDeps, settleTracking: () => void): Promise<ConsentOutcome> {
  try {
    const facts = await deps.gather();
    if (!facts.canRequestAds) return { ok: false };
    const tracking = mayAskTracking(facts) ? await askTracking(deps.requestTracking) : "not-asked";
    settleTracking();
    await deps.initialize();
    return {
      ok: true,
      nonPersonalized: decidePersonalization({
        gdprApplies: facts.gdprApplies,
        selectedPersonalised: facts.selectedPersonalised,
        tracking,
      }),
    };
  } catch {
    return { ok: false };
  } finally {
    // 추적 창 앞에서 끝난 길(동의 정보 실패, 광고 요청 불가)도 「물을 수 없음」으로 끝낸다. 카드가 영영 막히지 않게.
    settleTracking();
  }
}

export function createConsentGate(deps: ConsentDeps): ConsentGate {
  let inFlight: { outcome: Promise<ConsentOutcome>; tracking: Promise<void> } | null = null;
  return (onTrackingSettled) => {
    if (inFlight === null) {
      const tracking = createSignal();
      const outcome = run(deps, tracking.fire).then((result) => {
        if (!result.ok) inFlight = null;
        return result;
      });
      inFlight = { outcome, tracking: tracking.done };
    }
    void inFlight.tracking.then(onTrackingSettled);
    return inFlight.outcome;
  };
}
