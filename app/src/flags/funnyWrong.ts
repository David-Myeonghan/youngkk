// 웃긴 오답(funny-wrong) flag 로 새 판의 보기를 정한다. A = on(섞음, 기본) · B = off.
// 반반일 때 변형은 「기기 안의 설치 값 + 실험 이름」 해시로 정한다. 설치 값은 서버로 보내지 않고,
// 사용 기록의 익명 번호와 달리 동의를 끄고 켜도 바뀌지 않아 한 기기의 변형이 뒤집히지 않는다.
import { assignVariant } from "../../../quiz-core/experiment";
import type { KeyValue, RoundChoice } from "../../../quiz-state/progress";
import type { Flags } from "./remoteFlags";

export const FUNNY_WRONG_FLAG = "funny-wrong";
export const VARIANT_ON = "on";
export const VARIANT_OFF = "off";

export const INSTALL_KEY = "yk.install.v1";
export const OVERRIDE_KEY = "yk.devtools.funny-wrong.v1";

/** 테스트 도구의 강제값. auto 면 flag 를 따른다. */
export type FunnyOverride = "auto" | "on" | "off";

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

export function loadOverride(store: KeyValue): FunnyOverride {
  try {
    const value = store.get(OVERRIDE_KEY);
    return value === "on" || value === "off" ? value : "auto";
  } catch {
    return "auto";
  }
}

export function saveOverride(store: KeyValue, value: FunnyOverride): void {
  try {
    if (value === "auto") store.remove(OVERRIDE_KEY);
    else store.set(OVERRIDE_KEY, value);
  } catch {
    // 저장이 막히면 강제가 안 걸린다(자동과 같다).
  }
}

/**
 * 새 판의 웃긴 오답 여부와 실험 칸.
 * - 모두 A(또는 flag 없음) → 섞음, 실험 칸 없음. 모두 B → 안 섞음, 실험 칸 없음.
 * - 반반 → 해시로 on/off, 실험 칸 { exp, variant }.
 * - 강제(테스트 도구, override ≠ auto) → 상태와 상관없이 그 값. 반반이면 실험 칸에 forced: true 를 붙여 통계에서 뺀다.
 */
export function chooseFunnyWrong(flags: Flags, seed: string, override: FunnyOverride): RoundChoice {
  const flag = flags[FUNNY_WRONG_FLAG];
  const forced = override === "auto" ? null : override;
  if (flag?.state === "split") {
    const assigned = assignVariant(seed, {
      id: flag.experiment,
      enabled: true,
      variants: [{ name: VARIANT_ON, weight: 1 }, { name: VARIANT_OFF, weight: 1 }],
    });
    // assigned 는 enabled · 가중치 1:1 이라 늘 값이 있다. ?? VARIANT_ON 은 타입(string | null)을 닫으려고 둔다.
    const variant = forced ?? assigned ?? VARIANT_ON;
    return { funnyWrong: variant === VARIANT_ON, arm: forced === null ? { exp: flag.experiment, variant } : { exp: flag.experiment, variant, forced: true } };
  }
  if (forced !== null) return { funnyWrong: forced === VARIANT_ON };
  return { funnyWrong: flag?.state !== "all_b" };
}
