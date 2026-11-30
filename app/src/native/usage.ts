import { randomUUID } from "expo-crypto";
import pkg from "../../package.json";
import { DEFAULT_CONFIG } from "../../../quiz-core/config";
import { WEB_ORIGIN } from "../config";
import { createUsage } from "../usage/telemetry";
import { deviceStore } from "./storage";

// 앱의 사용 기록은 웹과 같은 서버 주소(웹 출처 + /api)로 보낸다. React Native 의 fetch 는 Origin 머리말을 싣지 않고,
// 서버는 Origin 이 없는 요청의 출처를 검사하지 않는다.
// 이 Hermes 에는 globalThis.crypto 가 없어서 익명 번호의 무작위 값은 expo-crypto 의 randomUUID 로 만든다
// (그대로 두면 공용 아이디 함수가 Math.random 으로 내려간다).
export const deviceUsage = createUsage({
  store: deviceStore,
  fetchFn: (input, init) => fetch(input, init),
  apiBase: `${WEB_ORIGIN}${DEFAULT_CONFIG.api}`,
  appVersion: pkg.version,
  newId: randomUUID,
  now: () => Date.now(),
  setTimer: (fn, ms) => setTimeout(fn, ms),
  clearTimer: (id) => clearTimeout(id),
});
