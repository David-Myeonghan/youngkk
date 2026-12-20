// flag 의 세 상태. Worker 타입(Env)이 없는 파일이라 서버(flags.ts)와 배포 확인(web/smoke)이 같이 가져다 쓴다.
export const FLAG_STATES = ["all_a", "split", "all_b"] as const;
export type FlagState = (typeof FLAG_STATES)[number];

export const isFlagState = (value: unknown): value is FlagState =>
  typeof value === "string" && (FLAG_STATES as readonly string[]).includes(value);
