import type { KeyValue } from "../../../quiz-state/progress";

/** 시험용 가짜 저장소. 들어 있는 값을 바로 볼 수 있게 Map 을 같이 준다. */
export function memoryStore(initial: Record<string, string> = {}): KeyValue & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial));
  return {
    data,
    get: (key) => data.get(key) ?? null,
    set: (key, value) => void data.set(key, value),
    remove: (key) => void data.delete(key),
  };
}

const boom = (): never => {
  throw new Error("저장소 고장");
};

/** 무엇을 하든 던지는 저장소. */
export const brokenStore: KeyValue = { get: boom, set: boom, remove: boom };
