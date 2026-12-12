/** iOS 추적 허용 상태. expo-tracking-transparency 의 PermissionStatus 를 이 모양으로 옮겨 쓴다. */
export type TrackingStatus = "granted" | "denied" | "undetermined";

/**
 * 시스템이 창 없이 요청을 끝냈을 때 다시 묻기 전에 기다리는 시간(밀리초). 합계 18.1초.
 * Apple 문서는 창 없이 닫히면 상태가 notDetermined 이고 다시 불러야 한다고만 적는다. 간격은 문서에 없고,
 * 같은 거절(지침 2.1, 추적 창을 못 찾음)을 이 간격의 재요청과 실기기 녹화로 넘긴 개발자의 보고를 따랐다.
 */
export const TRACKING_RETRY_DELAYS_MS: readonly number[] = [600, 1500, 3000, 5000, 8000];

export interface TrackingDeps {
  status(): Promise<TrackingStatus>;
  /** 시스템 창을 청하고, 끝난 뒤의 상태를 돌려준다. 창 없이 끝나면 undetermined 다. */
  request(): Promise<TrackingStatus>;
  waitUntilActive(): Promise<void>;
  sleep(ms: number): Promise<void>;
}

/**
 * 추적 허용 창에 답을 받는다. 이미 답했으면 묻지 않는다. iOS 는 앱이 앞에 있지 않거나 다른 권한 창이 떠 있으면
 * 창을 띄우지 않고 undetermined 로 끝내므로, 그때는 앞에 올 때를 기다려 간격을 두고 다시 묻는다.
 * 끝까지 답이 없으면 false(맞춤 아닌 광고)다.
 */
export async function askTrackingUntilAnswered(deps: TrackingDeps, delays: readonly number[] = TRACKING_RETRY_DELAYS_MS): Promise<boolean> {
  const current = await deps.status();
  if (current !== "undetermined") return current === "granted";
  for (let attempt = 0; attempt <= delays.length; attempt += 1) {
    await deps.waitUntilActive();
    const answer = await deps.request();
    if (answer !== "undetermined") return answer === "granted";
    if (attempt < delays.length) await deps.sleep(delays[attempt]);
  }
  return false;
}
