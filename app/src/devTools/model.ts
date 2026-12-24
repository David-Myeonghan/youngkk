// 테스트 도구 화면에 보일 글. 화면은 이 값만 그린다.
import { chooseVariant, EXPERIMENTS, type ExperimentDef, type Override } from "../flags/experiments";
import type { Flags } from "../flags/remoteFlags";

export const DEV_TOOLS_COPY = {
  title: "테스트 도구",
  hint: "TestFlight · 개발 빌드에만 보여요. 바꾸면 다음 판부터 써요. 고른 기기는 실험 숫자에서 빠져요.",
} as const;

/** 실험마다 자동 · A · B 세 칸. 칸 키는 저장하는 강제값과 같다. */
export function overrideOptions(def: ExperimentDef): { key: Override; label: string }[] {
  return [
    { key: "auto", label: "자동" },
    { key: def.a, label: def.aLabel },
    { key: def.b, label: def.bLabel },
  ];
}

/** 테스트 도구가 그릴 실험 목록(판에 싣는 순서). */
export const DEV_TOOLS_EXPERIMENTS = EXPERIMENTS;

const variantLabel = (def: ExperimentDef, variant: string): string => (variant === def.b ? def.bLabel : def.aLabel);

/** 지금 받아 둔 flag 와, 자동일 때 이 기기가 받을 값. */
export function devToolsStatus(flags: Flags, def: ExperimentDef, seed: string): string {
  const flag = flags[def.flag];
  const auto = chooseVariant(flags, def, seed, "auto").variant;
  const server =
    flag === undefined ? `받은 값 없음(모두 A)`
    : flag.state === "split" ? `반반 · ${flag.experiment}`
    : flag.state === "all_a" ? `모두 A(${def.aLabel})`
    : `모두 B(${def.bLabel})`;
  return `서버: ${server} · 자동이면 이 기기: ${variantLabel(def, auto)}`;
}
