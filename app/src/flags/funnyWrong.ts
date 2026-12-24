// 기기의 설치 값. 실험 flag 셋(experiments.ts)이 반반일 때 변형을 정하는 데 쓴다.
// 이름은 처음 실험(웃긴 오답) 때 붙인 것이다. 저장 키는 바꾸지 않는다(바꾸면 깔린 기기의 배정이 뒤집힌다).
import type { KeyValue } from "../../../quiz-state/progress";

export const INSTALL_KEY = "yk.install.v1";

/** 기기의 설치 값. 처음 부를 때 만들고 보관한다. 저장이 막힌 기기는 이번 실행 동안만 같은 값이다. */
export function installSeed(store: KeyValue, newId: () => string): string {
  try {
    const saved = store.get(INSTALL_KEY);
    if (saved !== null && saved !== "") return saved;
  } catch {
    // 읽기가 막힌 저장소. 새 값을 만든다.
  }
  const seed = newId();
  try {
    store.set(INSTALL_KEY, seed);
  } catch {
    // 저장이 막혀도 판은 만든다.
  }
  return seed;
}
