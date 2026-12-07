import { describe, expect, it } from "vitest";
import { BLOCKED_PERMISSIONS, KEPT_PERMISSIONS } from "./androidPermissions";

describe("BLOCKED_PERMISSIONS", () => {
  it("광고 식별자 권한은 막지 않는다 — 광고 SDK 가 쓴다 (뜻: 막으면 광고 SDK 가 광고 ID 를 못 읽는다)", () => {
    expect(KEPT_PERMISSIONS).toContain("com.google.android.gms.permission.AD_ID");
    expect(BLOCKED_PERMISSIONS).not.toContain("com.google.android.gms.permission.AD_ID");
  });

  it("외부 저장소 · 다른 앱 위에 그리기 · 푸시 · 설치 경로 권한은 막는다", () => {
    expect(BLOCKED_PERMISSIONS).toEqual(
      expect.arrayContaining([
        "android.permission.READ_EXTERNAL_STORAGE",
        "android.permission.WRITE_EXTERNAL_STORAGE",
        "android.permission.SYSTEM_ALERT_WINDOW",
        "com.google.android.c2dm.permission.RECEIVE",
        "com.google.android.finsky.permission.BIND_GET_INSTALL_REFERRER_SERVICE",
      ]),
    );
  });

  it("앱이 쓰는 권한은 막지 않는다 (알림 · 진동 · 인터넷 · 광고)", () => {
    for (const kept of KEPT_PERMISSIONS) expect(BLOCKED_PERMISSIONS).not.toContain(kept);
    expect(KEPT_PERMISSIONS).toEqual(
      expect.arrayContaining([
        "android.permission.INTERNET",
        "android.permission.ACCESS_NETWORK_STATE",
        "android.permission.POST_NOTIFICATIONS",
        "android.permission.RECEIVE_BOOT_COMPLETED",
        "android.permission.WAKE_LOCK",
        "android.permission.VIBRATE",
      ]),
    );
  });

  it("같은 권한이 두 번 들어가지 않는다", () => {
    expect(new Set(BLOCKED_PERMISSIONS).size).toBe(BLOCKED_PERMISSIONS.length);
  });
});
