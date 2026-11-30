import { describe, expect, it, vi } from "vitest";
import { ANON_KEY } from "../../../telemetry/anonId";
import { QUEUE_KEY } from "../../../telemetry/queue";
import { USAGE_CONSENT_KEY, USAGE_GRANTED_AT_KEY, type UsageConsent } from "../consent/usage";
import { memoryStore } from "../testing/memoryStore";
import { createUsage } from "./telemetry";

const API = "http://localhost:4183/api";
const T0 = 1_700_000_000_000;
/** 저장된 granted 가 고른 시각. 기본 시계(T0)보다 앞이라 T0 에 시작한 판은 기록한다. */
const GRANTED_BEFORE = T0 - 60_000;

function setup(stored: UsageConsent = "unasked", fetchImpl?: typeof fetch, extra: Record<string, string> = {}) {
  const initial: Record<string, string> = stored === "unasked" ? {} : { [USAGE_CONSENT_KEY]: stored };
  if (stored === "granted") initial[USAGE_GRANTED_AT_KEY] = String(GRANTED_BEFORE);
  const store = memoryStore({ ...initial, ...extra });
  const timers = new Map<number, () => void>();
  let nextTimer = 1;
  const fetchFn = vi.fn<typeof fetch>(fetchImpl ?? (async () => new Response(null, { status: 204 })));
  const setTimer = vi.fn((fn: () => void) => {
    const id = nextTimer++;
    timers.set(id, fn);
    return id;
  });
  let ids = 0;
  const clock = { now: T0 };
  const usage = createUsage({
    store,
    fetchFn,
    apiBase: API,
    appVersion: "1.2.3",
    newId: () => `anon-test-${++ids}-abcdef`,
    now: () => clock.now,
    setTimer,
    clearTimer: (id) => void timers.delete(id),
  });
  /** 걸려 있는 타이머를 모두 돌리고 날아간 요청이 끝날 때까지 기다린다. */
  const settle = async () => {
    const pending = [...timers.values()];
    timers.clear();
    pending.forEach((fn) => fn());
    for (let i = 0; i < 10; i += 1) await Promise.resolve();
    await new Promise((resolve) => setTimeout(resolve, 0));
  };
  const bodies = () => fetchFn.mock.calls.map(([, init]) => JSON.parse(String(init?.body)));
  const sentNames = () => bodies().flatMap((b: { events: { name: string }[] }) => b.events.map((e) => e.name));
  /** 한 판 전체: 시작, 열 문제, 끝, 공유. 판의 시작 시각으로 거른다. */
  const playRound = (startedAt: number) => {
    usage.trackRound(startedAt, "round_start", { size: 10, newCount: 3, resumed: false });
    for (let i = 0; i < 10; i += 1) usage.trackRound(startedAt, "question_answered", { index: i, correct: true });
    usage.trackRound(startedAt, "round_complete", { correct: 10, total: 10 });
    usage.trackRound(startedAt, "share_click");
    usage.trackRound(startedAt, "share_done", { via: "native", completed: true });
  };
  return { usage, store, timers, fetchFn, setTimer, settle, bodies, sentNames, clock, playRound };
}

const FULL_ROUND = ["round_start", ...Array.from({ length: 10 }, () => "question_answered"), "round_complete", "share_click", "share_done"];

describe("동의 전 · 거절 뒤에는 아무것도 하지 않는다", () => {
  it.each(["unasked", "denied"] as const)("%s: 100번 불러도 요청 0번, 대기열 · 익명 번호 키가 없고 타이머도 없다", async (stored) => {
    const t = setup(stored);
    for (let i = 0; i < 100; i += 1) {
      t.usage.track("app_open", { fromShare: false });
      t.usage.trackRound(T0, "question_answered", { index: i, correct: true });
    }
    t.usage.leave();
    await t.settle();
    expect(t.fetchFn).not.toHaveBeenCalled();
    expect(t.store.data.has(QUEUE_KEY)).toBe(false);
    expect(t.store.data.has(ANON_KEY)).toBe(false);
    expect(t.setTimer).not.toHaveBeenCalled();
    expect(t.usage.consent()).toBe(stored);
  });
});

describe("「보내기」 뒤에 시작한 판만 나간다", () => {
  it("열 문제를 다 풀고 「보내기」를 고른 뒤 결과를 열어도 그 판은 한 건도 나가지 않는다", async () => {
    const t = setup("unasked");
    const startedAt = t.clock.now;
    t.playRound(startedAt);
    t.clock.now += 60_000;
    t.usage.setConsent("granted");
    // 결과 화면에서 처음 끝낸 판으로 적히고, 공유도 그 판에서 한다
    t.usage.trackRound(startedAt, "round_complete", { correct: 10, total: 10 });
    t.usage.trackRound(startedAt, "share_click");
    t.usage.trackRound(startedAt, "share_done", { via: "native", completed: true });
    await t.settle();
    expect(t.fetchFn).not.toHaveBeenCalled();
    expect(t.store.data.has(QUEUE_KEY)).toBe(false);
  });

  it("세 문제를 풀고 「보내기」, 나머지 일곱 문제 · 끝 · 공유도 그 판이면 나가지 않는다", async () => {
    const t = setup("unasked");
    const startedAt = t.clock.now;
    for (let i = 0; i < 3; i += 1) t.usage.trackRound(startedAt, "question_answered", { index: i, correct: true });
    t.clock.now += 30_000;
    t.usage.setConsent("granted");
    for (let i = 3; i < 10; i += 1) t.usage.trackRound(startedAt, "question_answered", { index: i, correct: true });
    t.usage.trackRound(startedAt, "round_start", { size: 10, newCount: 3, resumed: true });
    t.usage.trackRound(startedAt, "round_complete", { correct: 10, total: 10 });
    await t.settle();
    expect(t.fetchFn).not.toHaveBeenCalled();
  });

  it("「보내기」 뒤에 시작한 판은 시작 · 열 문제 · 끝 · 공유가 모두 나간다. 판에 묶이지 않은 app_open 도 나간다", async () => {
    const t = setup("unasked");
    t.usage.track("app_open", { fromShare: false });
    t.usage.setConsent("granted");
    t.usage.track("app_open", { fromShare: false });
    t.clock.now += 1_000;
    t.playRound(t.clock.now);
    await t.settle();
    expect(t.sentNames()).toEqual(["app_open", ...FULL_ROUND]);
  });

  it("고른 그 순간에 시작한 판도 기록한다", async () => {
    const t = setup("unasked");
    t.usage.setConsent("granted");
    t.playRound(t.clock.now);
    await t.settle();
    expect(t.sentNames()).toEqual(FULL_ROUND);
  });

  it("끄고 다시 켜면 새로 고른 시각부터다: 두 번의 「보내기」 사이에 시작한 판은 조용하다", async () => {
    const t = setup("unasked");
    t.usage.setConsent("granted");
    t.clock.now += 1_000;
    t.usage.setConsent("denied");
    t.clock.now += 1_000;
    const between = t.clock.now;
    t.usage.trackRound(between, "round_start", { size: 10, newCount: 3, resumed: false });
    t.clock.now += 1_000;
    t.usage.setConsent("granted");
    t.playRound(between);
    await t.settle();
    expect(t.fetchFn).not.toHaveBeenCalled();
    t.clock.now += 1_000;
    t.playRound(t.clock.now);
    await t.settle();
    expect(t.sentNames()).toEqual(FULL_ROUND);
  });

  it("이미 granted 인데 다시 「보내기」가 와도 고른 시각을 옮기지 않는다", async () => {
    const t = setup("unasked");
    t.usage.setConsent("granted");
    const startedAt = t.clock.now + 500;
    t.clock.now += 1_000;
    t.usage.setConsent("granted");
    t.playRound(startedAt);
    await t.settle();
    expect(t.sentNames()).toEqual(FULL_ROUND);
  });

  it("고른 시각은 저장되어 다음 실행에도 쓴다: 그 전에 시작한 판은 조용하고 뒤의 판은 나간다", async () => {
    const t = setup("granted");
    t.playRound(GRANTED_BEFORE - 1);
    await t.settle();
    expect(t.fetchFn).not.toHaveBeenCalled();
    t.playRound(GRANTED_BEFORE);
    t.usage.track("app_open", { fromShare: false });
    await t.settle();
    expect(t.sentNames()).toEqual([...FULL_ROUND, "app_open"]);
  });

  it("「보내기」를 고르면 동의 값과 고른 시각이 저장된다", () => {
    const t = setup("unasked");
    t.usage.setConsent("granted");
    expect(t.store.data.get(USAGE_CONSENT_KEY)).toBe("granted");
    expect(t.store.data.get(USAGE_GRANTED_AT_KEY)).toBe(String(T0));
    expect(t.usage.consent()).toBe("granted");
  });

  it("본문은 웹과 같은 모양에 host 「app」과 앱 버전을 싣고, 주소는 apiBase/events 다", async () => {
    const t = setup("granted");
    t.usage.trackRound(T0, "round_complete", { correct: 7, total: 10 });
    await t.settle();
    expect(t.fetchFn).toHaveBeenCalledTimes(1);
    expect(t.fetchFn.mock.calls[0]?.[0]).toBe(`${API}/events`);
    expect(t.bodies()[0]).toEqual({
      anonId: "anon-test-1-abcdef",
      locale: "ko-KR",
      host: "app",
      appVersion: "1.2.3",
      events: [{ name: "round_complete", at: T0, props: { correct: 7, total: 10 } }],
    });
  });

  it("leave 는 타이머를 기다리지 않고 바로 보낸다", async () => {
    const t = setup("granted");
    t.usage.track("app_open", { fromShare: false });
    t.usage.leave();
    for (let i = 0; i < 10; i += 1) await Promise.resolve();
    expect(t.fetchFn).toHaveBeenCalledTimes(1);
  });
});

describe("「보내기」로 바꿀 때는 빈 대기열 · 새 익명 번호로 시작한다", () => {
  it("전에 지우지 못하고 남은 대기열 · 익명 번호가 있어도 먼저 지운다", async () => {
    const stale = JSON.stringify([{ name: "round_start", at: T0 - 5_000, props: { size: 10 } }]);
    const t = setup("denied", undefined, { [QUEUE_KEY]: stale, [ANON_KEY]: "anon-stale-0000" });
    t.usage.setConsent("granted");
    expect(t.store.data.has(QUEUE_KEY)).toBe(false);
    expect(t.store.data.has(ANON_KEY)).toBe(false);
    t.usage.track("app_open", { fromShare: false });
    await t.settle();
    expect(t.sentNames()).toEqual(["app_open"]);
    expect(t.bodies()[0].anonId).toBe("anon-test-1-abcdef");
  });
});

describe("「안 보내기」로 바꾸면", () => {
  it("쌓인 대기열과 익명 번호를 지우고, 걸려 있던 보내기 타이머도 멈춘다", async () => {
    const t = setup("granted", async () => new Response(null, { status: 503 }));
    t.usage.trackRound(T0, "round_start", { size: 10, newCount: 3, resumed: false });
    await t.settle();
    t.usage.trackRound(T0, "question_answered", { index: 0, correct: true });
    expect(t.store.data.has(QUEUE_KEY)).toBe(true);
    expect(t.store.data.has(ANON_KEY)).toBe(true);
    expect(t.timers.size).toBe(1);
    const sentBefore = t.fetchFn.mock.calls.length;

    t.usage.setConsent("denied");
    expect(t.timers.size).toBe(0);
    expect(t.store.data.has(QUEUE_KEY)).toBe(false);
    expect(t.store.data.has(ANON_KEY)).toBe(false);
    expect(t.store.data.has(USAGE_GRANTED_AT_KEY)).toBe(false);
    expect(t.store.data.get(USAGE_CONSENT_KEY)).toBe("denied");
    t.usage.track("app_open", { fromShare: false });
    t.usage.leave();
    await t.settle();
    expect(t.fetchFn.mock.calls.length).toBe(sentBefore);
    expect(t.store.data.has(QUEUE_KEY)).toBe(false);
  });

  it("다시 「보내기」를 고르면 지운 것은 나가지 않고 새 익명 번호로 시작한다", async () => {
    const t = setup("granted", async () => new Response(null, { status: 503 }));
    t.usage.trackRound(T0, "round_start", { size: 10, newCount: 3, resumed: false });
    await t.settle();
    const oldId = t.bodies()[0]?.anonId;
    t.usage.setConsent("denied");
    t.fetchFn.mockImplementation(async () => new Response(null, { status: 204 }));
    t.usage.setConsent("granted");
    t.usage.track("app_open", { fromShare: false });
    await t.settle();
    const last = t.bodies().at(-1);
    expect(last.events.map((e: { name: string }) => e.name)).toEqual(["app_open"]);
    expect(last.anonId).not.toBe(oldId);
  });

  it("날아가던 묶음이 끝나도 대기열을 다시 적지 않고, 남은 묶음을 이어 보내지 않는다", async () => {
    let answer: (res: Response) => void = () => undefined;
    const t = setup("granted", () => new Promise<Response>((resolve) => (answer = resolve)));
    for (let i = 0; i < 60; i += 1) t.usage.trackRound(T0, "question_answered", { index: i % 10, correct: true });
    t.usage.leave();
    for (let i = 0; i < 10; i += 1) await Promise.resolve();
    expect(t.fetchFn).toHaveBeenCalledTimes(1);

    t.usage.setConsent("denied");
    answer(new Response(null, { status: 204 }));
    await t.settle();
    expect(t.fetchFn).toHaveBeenCalledTimes(1);
    expect(t.store.data.has(QUEUE_KEY)).toBe(false);
    expect(t.store.data.has(ANON_KEY)).toBe(false);
  });
});
