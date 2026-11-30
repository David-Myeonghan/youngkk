import type { KeyValue } from "../../../quiz-state/progress";

export const USAGE_CONSENT_KEY = "yk.consent.usage.v1";
/** 「보내기」를 고른 시각(밀리초). 그 뒤에 시작한 판만 기록한다. */
export const USAGE_GRANTED_AT_KEY = "yk.consent.usage-granted-at.v1";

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
 * granted 는 고른 시각(now)을 먼저 적고 동의 값을 적는다. 시각 쓰기만 실패하면 granted 인데 시각이 없어 어떤 판도 기록하지 않는다(보내지 않는 쪽).
 */
export function saveUsageConsent(store: KeyValue, value: UsageConsent, now: number): void {
  if (value === "granted") {
    attempt(() => store.set(USAGE_GRANTED_AT_KEY, String(now)));
    attempt(() => store.set(USAGE_CONSENT_KEY, value));
    return;
  }
  // 지우기가 실패하면 denied 는 아래 쓰기에 맡긴다. unasked 는 더 할 수 있는 것이 없다.
  attempt(() => store.remove(USAGE_CONSENT_KEY));
  attempt(() => store.remove(USAGE_GRANTED_AT_KEY));
  if (value === "unasked") return;
  // 이번 값만 잃는다. 위에서 먼저 지웠으므로 옛 granted 가 남지 않는다.
  attempt(() => store.set(USAGE_CONSENT_KEY, value));
}

/** 동의가 granted 이고 고른 시각이 온전한 0 이상의 정수일 때만 그 시각. 아니면 null(어떤 판도 기록하지 않는다). */
export function loadUsageGrantedAt(store: KeyValue): number | null {
  if (loadUsageConsent(store) !== "granted") return null;
  let raw: string | null;
  try {
    raw = store.get(USAGE_GRANTED_AT_KEY);
  } catch {
    return null;
  }
  if (raw === null || !/^\d+$/.test(raw)) return null;
  const at = Number(raw);
  return Number.isSafeInteger(at) ? at : null;
}

/**
 * 한 판의 이벤트(시작 · 답 · 끝 · 공유)를 보내도 되는지. 「보내기」를 고른 뒤(같은 시각 포함)에 시작한 판만이다.
 * 고르기 전에 시작한 판은 고른 뒤에 끝내도 한 건도 보내지 않는다. 판의 일부만 남으면 고르기 전의 답이 점수에 섞여 나간다.
 */
export const roundTrackable = (roundStartedAt: number, grantedAt: number | null): boolean => grantedAt !== null && roundStartedAt >= grantedAt;

function attempt(write: () => void): void {
  try {
    write();
  } catch {
    // 저장소가 막혔다. 동의는 보내지 않는 쪽으로만 틀어진다(위 설명).
  }
}
