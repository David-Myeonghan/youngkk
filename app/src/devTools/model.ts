// 테스트 도구 화면에 보일 글. 화면은 이 값만 그린다.
import { chooseFunnyWrong, FUNNY_WRONG_FLAG, type FunnyOverride } from "../flags/funnyWrong";
import type { Flags } from "../flags/remoteFlags";

export const DEV_TOOLS_COPY = {
  title: "테스트 도구",
  funnyWrong: "웃긴 오답",
  hint: "TestFlight · 개발 빌드에만 보여요. 바꾸면 다음 판부터 써요. 고른 기기는 실험 숫자에서 빠져요.",
} as const;

export const OVERRIDE_OPTIONS: readonly { key: FunnyOverride; label: string }[] = [
  { key: "auto", label: "자동" },
  { key: "on", label: "켬" },
  { key: "off", label: "끔" },
];

const STATE_LABEL = { all_a: "모두 A(켬)", split: "반반", all_b: "모두 B(끔)" } as const;

/** 지금 받아 둔 flag 와, 자동일 때 이 기기가 받을 값. */
export function devToolsStatus(flags: Flags, seed: string): string {
  const flag = flags[FUNNY_WRONG_FLAG];
  const auto = chooseFunnyWrong(flags, seed, "auto");
  const server = flag === undefined ? "받은 값 없음(모두 A)" : flag.state === "split" ? `반반 · ${flag.experiment}` : STATE_LABEL[flag.state];
  return `서버: ${server} · 자동이면 이 기기: ${auto.funnyWrong ? "켬" : "끔"}`;
}
