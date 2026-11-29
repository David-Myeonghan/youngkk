import { fallbackStore } from "@yk/quiz-state/fallbackStore";
import type { KeyValue } from "@yk/quiz-state/progress";

type WebStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** localStorage 를 공용 fallbackStore 에 잇는다. 막히거나 던질 때의 규칙은 그쪽에 있다. */
export function createStore(open: () => WebStorage | undefined = () => globalThis.localStorage): KeyValue {
  return fallbackStore(() => {
    const storage = open();
    if (storage === undefined) return null;
    return {
      get: (key) => storage.getItem(key),
      set: (key, value) => storage.setItem(key, value),
      remove: (key) => storage.removeItem(key),
    };
  });
}
