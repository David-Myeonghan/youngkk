import type { KeyValue } from "../../../quiz-state/progress";

export const USAGE_CONSENT_KEY = "yk.consent.usage.v1";

export type UsageConsent = "unasked" | "granted" | "denied";

/** 모르는 값 · 읽기 실패는 unasked 다. 동의를 확인하지 못하면 보내지 않는 쪽으로 읽는다. */
export function loadUsageConsent(store: KeyValue): UsageConsent {
  let raw: string | null;
  try {
    raw = store.get(USAGE_CONSENT_KEY);
  } catch {
    return "unasked";
  }
  return raw === "granted" || raw === "denied" ? raw : "unasked";
}

/**
 * granted 가 아닌 값은 먼저 지우고 쓴다. 그래야 쓰기가 실패해도 저장소에 옛 granted 가 남지 않고,
 * 다음 실행은 unasked 로 읽어 보내지 않는다. granted 쓰기가 실패하면 다음 실행은 전 값(unasked · denied)을 읽어 역시 보내지 않는다.
 */
export function saveUsageConsent(store: KeyValue, value: UsageConsent): void {
  if (value !== "granted") {
    try {
      store.remove(USAGE_CONSENT_KEY);
    } catch {
      // 지우기가 실패하면 denied 는 아래 쓰기에 맡긴다. unasked 는 더 할 수 있는 것이 없다.
    }
    if (value === "unasked") return;
  }
  try {
    store.set(USAGE_CONSENT_KEY, value);
  } catch {
    // 이번 값만 잃는다. denied 는 위에서 먼저 지웠으므로 옛 granted 가 남지 않는다.
  }
}
