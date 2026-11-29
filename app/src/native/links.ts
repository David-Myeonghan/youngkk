import { Linking } from "react-native";

/**
 * 주소를 기기의 다른 앱(브라우저 · 메일)으로 연다. 열 앱이 없으면(메일 앱이 없는 기기 · 시뮬레이터) Linking 이 거절하는데,
 * 그때는 아무 일도 일어나지 않고 앱도 멈추지 않는다. 대신 보여 주는 화면은 없다 — 설정의 문의 줄은 주소를 글로 보이고 있어서
 * 사용자가 직접 옮길 수 있지만, 개인정보 처리방침 줄은 누른 뒤 아무 변화가 없다.
 */
export function openExternal(url: string): void {
  Linking.openURL(url).catch(() => undefined);
}
