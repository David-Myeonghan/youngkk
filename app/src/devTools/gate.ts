/** TestFlight 빌드에만 넣는 깃발 값(eas.json 의 testflight 프로필 env EXPO_PUBLIC_DEV_TOOLS). */
export const DEV_TOOLS_FLAG = "testflight";

export type DevToolsInput = {
  /** 개발 빌드(__DEV__). */
  dev: boolean;
  /** 빌드 때 넣은 EXPO_PUBLIC_DEV_TOOLS. */
  flag: string | undefined;
  /** 이 설치가 sandbox(TestFlight · Xcode 로 깐 빌드 · 시뮬레이터)인지. App Store 설치면 false. */
  sandbox: boolean;
};

/**
 * 설정의 「테스트 도구」를 보일지. 개발 빌드는 늘 보인다.
 * 릴리스 빌드는 두 겹이 다 맞을 때만: testflight 프로필로 빌드했고(깃발) 실제로 sandbox 로 깔렸을 때.
 * sandbox 하나로는 못 가른다 — 심사 빌드도 sandbox 영수증이라 심사자에게 보인다. 스토어 제출용(production 프로필)에는 깃발이 없다.
 * 같은 규칙: 오후 네시 apps/fourpm/app/src/core/devTools.ts.
 */
export function devToolsEnabled(input: DevToolsInput): boolean {
  if (input.dev) return true;
  return input.flag === DEV_TOOLS_FLAG && input.sandbox;
}
