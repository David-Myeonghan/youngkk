// 앱이 읽는 실험 flag 셋과, 새 판마다 그 변형을 정하는 규칙. A = 모두 A 일 때의 화면(기본), B = 바꾼 화면.
// 반반일 때 변형은 「기기 안의 설치 값 + 실험 이름」 해시로 정한다. 실험 이름이 달라 실험끼리의 배정은 서로 따로다.
// 설치 값은 서버로 보내지 않고, 사용 기록의 익명 번호와 달리 동의를 끄고 켜도 바뀌지 않아 한 기기의 변형이 뒤집히지 않는다.
import { assignVariant } from "../../../quiz-core/experiment";
import type { KeyValue, ResultCopy, RoundArm, RoundChoice, ShareLabel } from "../../../quiz-state/progress";
import type { Flags } from "./remoteFlags";

export interface ExperimentDef {
  /** 서버 flag 이름(api/src/flags.ts 의 FLAGS). */
  flag: string;
  a: string;
  b: string;
  /** 테스트 도구의 강제값을 두는 저장 키(TestFlight · 개발 빌드만). */
  overrideKey: string;
  /** 테스트 도구에 보일 이름과 두 변형의 이름. */
  label: string;
  aLabel: string;
  bLabel: string;
}

export const FUNNY_WRONG = {
  flag: "funny-wrong", a: "on", b: "off", overrideKey: "yk.devtools.funny-wrong.v1", label: "웃긴 오답", aLabel: "켬", bLabel: "끔",
} as const satisfies ExperimentDef;
export const SHARE_LABEL = {
  flag: "share-label", a: "share", b: "quiz", overrideKey: "yk.devtools.share-label.v1", label: "공유 버튼 글", aLabel: "공유하기", bLabel: "문제 내기",
} as const satisfies ExperimentDef;
export const RESULT_COPY_FLAG = {
  flag: "result-copy", a: "now", b: "new", overrideKey: "yk.devtools.result-copy.v1", label: "결과 문구", aLabel: "지금", bLabel: "새 문구",
} as const satisfies ExperimentDef;

/** 테스트 도구에 보이는 순서. 판에 싣는 순서는 chooseRound 가 정한다. */
export const EXPERIMENTS = [FUNNY_WRONG, SHARE_LABEL, RESULT_COPY_FLAG] as const;

/** 테스트 도구의 강제값: auto(flag 를 따름) 또는 그 실험의 변형 이름. */
export type Override<D extends ExperimentDef = ExperimentDef> = "auto" | D["a"] | D["b"];

/** 강제값으로 받는 것은 그 실험의 변형 이름뿐이다. 그 밖의 값(모르는 글 · 없음)은 auto. */
export function toOverride<D extends ExperimentDef>(def: D, value: string | null): Override<D> {
  return value === def.a || value === def.b ? value : "auto";
}

export function loadOverride<D extends ExperimentDef>(store: KeyValue, def: D): Override<D> {
  try {
    return toOverride(def, store.get(def.overrideKey));
  } catch {
    return "auto";
  }
}

export function saveOverride<D extends ExperimentDef>(store: KeyValue, def: D, value: Override<D>): void {
  try {
    if (value === "auto") store.remove(def.overrideKey);
    else store.set(def.overrideKey, value);
  } catch {
    // 저장이 막히면 강제가 안 걸린다(자동과 같다).
  }
}

/**
 * 한 실험의 새 판 변형과 실험 칸.
 * - 모두 A(또는 flag 없음) → a, 실험 칸 없음. 모두 B → b, 실험 칸 없음.
 * - 반반 → 해시로 a/b, 실험 칸 { exp, variant }.
 * - 강제(테스트 도구, override ≠ auto) → 상태와 상관없이 그 값. 반반이면 실험 칸은 그대로 생긴다.
 *   강제 표시(forced)는 여기서 붙이지 않는다. 판 전체에 붙여야 하므로 chooseRound 한 곳에서 붙인다.
 */
export function chooseVariant<D extends ExperimentDef>(flags: Flags, def: D, seed: string, override: Override<D>): { variant: D["a"] | D["b"]; arm?: RoundArm } {
  const flag = flags[def.flag];
  const forced = override === "auto" ? null : override;
  if (flag?.state === "split") {
    const assigned = assignVariant(seed, {
      id: flag.experiment,
      enabled: true,
      variants: [{ name: def.a, weight: 1 }, { name: def.b, weight: 1 }],
    });
    // assigned 는 enabled · 가중치 1:1 이라 늘 a 나 b 다. b 가 아니면 a 로 읽어 타입(string | null)을 닫는다.
    const variant: D["a"] | D["b"] = forced ?? (assigned === def.b ? def.b : def.a);
    return { variant, arm: { exp: flag.experiment, variant } };
  }
  if (forced !== null) return { variant: forced };
  return { variant: flag?.state === "all_b" ? def.b : def.a };
}

/**
 * 새 판의 화면 값과 실험 칸들. override 는 실험마다 강제값을 준다(테스트 도구가 꺼진 빌드는 늘 auto).
 * 강제값이 하나라도 있으면(그 flag 가 반반이 아니어도) 그 판의 실험 칸 전부에 forced: true 를 붙인다.
 * 강제한 판은 다른 실험의 화면도 섞인 판이라, 노출 · 완주 · 공유 · 링크 열림에서 통째로 빠져야 숫자가 맞는다.
 */
export function chooseRound(flags: Flags, seed: string, override: (def: ExperimentDef) => Override = () => "auto"): RoundChoice {
  let anyForced = false;
  const pick = <D extends ExperimentDef>(def: D) => {
    const effective = toOverride(def, override(def));
    if (effective !== "auto") anyForced = true;
    return chooseVariant(flags, def, seed, effective);
  };
  const funny = pick(FUNNY_WRONG);
  const share = pick(SHARE_LABEL);
  const copy = pick(RESULT_COPY_FLAG);
  // 판에 싣는 순서. arms 글은 200자를 넘으면 뒤의 실험부터 빼므로(quiz-core/shareArms.ts) 앞에 둘수록 끝까지 남는다.
  const arms = [funny, share, copy].flatMap((p) => (p.arm === undefined ? [] : [p.arm]));
  return {
    funnyWrong: funny.variant === FUNNY_WRONG.a,
    shareLabel: share.variant satisfies ShareLabel,
    resultCopy: copy.variant satisfies ResultCopy,
    arms: anyForced ? arms.map((arm) => ({ ...arm, forced: true as const })) : arms,
  };
}
