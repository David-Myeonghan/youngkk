import Storage from "expo-sqlite/kv-store";
import { fallbackStore } from "../../../quiz-state/fallbackStore";
import type { KeyValue } from "../../../quiz-state/progress";

// expo-sqlite 의 kv-store 는 동기 API(getItemSync · setItemSync · removeItemSync)가 있어
// 공용 상태 모듈의 동기 KeyValue 에 그대로 맞는다. 던지는 경우는 fallbackStore 가 메모리로 받는다.
export const deviceStore: KeyValue = fallbackStore(() => ({
  get: (key) => Storage.getItemSync(key),
  set: (key, value) => Storage.setItemSync(key, value),
  remove: (key) => void Storage.removeItemSync(key),
}));
