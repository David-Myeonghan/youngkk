import { requireOptionalNativeModule } from "expo";

type InstallSourceNative = { isSandbox(): boolean };

// 네이티브 모듈이 없는 빌드(안드로이드 · 이 모듈 전에 만든 개발 빌드)에서는 null 이고, 그러면 sandbox 가 아니라고 본다.
const native = requireOptionalNativeModule<InstallSourceNative>("InstallSource");

/** 이 설치가 sandbox(TestFlight · Xcode 로 깐 빌드 · 시뮬레이터)인지. 모르면 false. */
export function isSandboxInstall(): boolean {
  try {
    return native?.isSandbox() === true;
  } catch {
    return false;
  }
}
