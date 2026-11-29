import type { KeyValue } from "../../../quiz-state/progress";

export const USAGE_CONSENT_KEY = "yk.consent.usage.v1";

export type UsageConsent = "unasked" | "granted" | "denied";

/** 모르는 값 · 읽기 실패는 unasked 다. 동의를 확인하지 못하면 보내지 않는 쪽으로 기운다. */
export function loadUsageConsent(store: KeyValue): UsageConsent {
  let raw: string | null;
  try {
    raw = store.get(USAGE_CONSENT_KEY);
  } catch {
    return "unasked";
  }
  return raw === "granted" || raw === "denied" ? raw : "unasked";
}

export function saveUsageConsent(store: KeyValue, value: UsageConsent): void {
  try {
    if (value === "unasked") store.remove(USAGE_CONSENT_KEY);
    else store.set(USAGE_CONSENT_KEY, value);
  } catch {
    // 저장 실패면 다음 실행에서 unasked 로 다시 묻는다
  }
}
