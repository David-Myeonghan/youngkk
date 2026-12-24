import { describe, expect, it } from "vitest";
import type { Progress } from "../../../quiz-state/progress";
import { trackRoundStart } from "./roundStart";

const progress: Progress = { roundId: "r", wordIds: ["a"], answers: [], startedAt: 1 };
const record = () => {
  const calls: [number, string, unknown][] = [];
  return { calls, usage: { trackRound: (at: number, name: string, props?: unknown) => void calls.push([at, name, props]) } };
};

describe("trackRoundStart", () => {
  it("실험 칸이 없는 판은 round_start 만", () => {
    const { calls, usage } = record();
    trackRoundStart(usage, progress, [], false);
    expect(calls.map((c) => c[1])).toEqual(["round_start"]);
  });

  it("실험 칸이 있으면 같은 판 시각으로 실험마다 experiment_exposure 를 한 건씩 보낸다", () => {
    const { calls, usage } = record();
    const arms = [{ exp: "funny-wrong-1", variant: "off", forced: true as const }, { exp: "share-label-1", variant: "quiz" }];
    trackRoundStart(usage, { ...progress, arms }, [], true);
    expect(calls).toEqual([
      [1, "round_start", { size: 1, newCount: 0, resumed: true }],
      [1, "experiment_exposure", { exp: "funny-wrong-1", variant: "off", forced: true }],
      [1, "experiment_exposure", { exp: "share-label-1", variant: "quiz" }],
    ]);
  });
});
