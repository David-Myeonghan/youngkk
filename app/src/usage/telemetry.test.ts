import { describe, expect, it, vi } from "vitest";
import { ANON_KEY } from "../../../telemetry/anonId";
import { QUEUE_KEY } from "../../../telemetry/queue";
import { USAGE_CONSENT_KEY, type UsageConsent } from "../consent/usage";
import { memoryStore } from "../testing/memoryStore";
import { createUsage } from "./telemetry";

const API = "http://localhost:4183/api";

function setup(stored: UsageConsent = "unasked", fetchImpl?: typeof fetch) {
  const store = memoryStore(stored === "unasked" ? {} : { [USAGE_CONSENT_KEY]: stored });
  const timers = new Map<number, () => void>();
  let nextTimer = 1;
  const fetchFn = vi.fn<typeof fetch>(fetchImpl ?? (async () => new Response(null, { status: 204 })));
  const setTimer = vi.fn((fn: () => void) => {
    const id = nextTimer++;
    timers.set(id, fn);
    return id;
  });
  let ids = 0;
  const usage = createUsage({
    store,
    fetchFn,
    apiBase: API,
    appVersion: "1.2.3",
    newId: () => `anon-test-${++ids}-abcdef`,
    now: () => 1_700_000_000_000,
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
  return { usage, store, timers, fetchFn, setTimer, settle, bodies, sentNames };
}

describe("동의 전 · 거절 뒤에는 아무것도 하지 않는다", () => {
  it.each(["unasked", "denied"] as const)("%s: track 을 100번 불러도 요청 0번, 대기열 · 익명 번호 키가 없고 타이머도 없다", async (stored) => {
    const t = setup(stored);
    for (let i = 0; i < 100; i += 1) t.usage.track("question_answered", { index: i, correct: true });
    t.usage.leave();
    await t.settle();
    expect(t.fetchFn).not.toHaveBeenCalled();
    expect(t.store.data.has(QUEUE_KEY)).toBe(false);
    expect(t.store.data.has(ANON_KEY)).toBe(false);
    expect(t.setTimer).not.toHaveBeenCalled();
    expect(t.usage.consent()).toBe(stored);
  });
});

describe("동의한 뒤의 이벤트만 나간다", () => {
  it("동의 전에 부른 이벤트는 「보내기」 뒤에도 나가지 않는다", async () => {
    const t = setup("unasked");
    t.usage.track("app_open", { fromShare: false });
    t.usage.track("round_start", { size: 10, newCount: 3, resumed: false });
    t.usage.setConsent("granted");
    t.usage.track("question_answered", { index: 0, correct: true });
    await t.settle();
    expect(t.sentNames()).toEqual(["question_answered"]);
  });

  it("「보내기」는 저장되고, 다음 실행은 처음부터 보낸다", async () => {
    const first = setup("unasked");
    first.usage.setConsent("granted");
    expect(first.store.data.get(USAGE_CONSENT_KEY)).toBe("granted");
    expect(first.usage.consent()).toBe("granted");

    const next = setup("granted");
    next.usage.track("app_open", { fromShare: false });
    await next.settle();
    expect(next.sentNames()).toEqual(["app_open"]);
  });

  it("본문은 웹과 같은 모양에 host 「app」과 앱 버전을 싣고, 주소는 apiBase/events 다", async () => {
    const t = setup("granted");
    t.usage.track("round_complete", { correct: 7, total: 10 });
    await t.settle();
    expect(t.fetchFn).toHaveBeenCalledTimes(1);
    expect(t.fetchFn.mock.calls[0]?.[0]).toBe(`${API}/events`);
    expect(t.bodies()[0]).toEqual({
      anonId: "anon-test-1-abcdef",
      locale: "ko-KR",
      host: "app",
      appVersion: "1.2.3",
      events: [{ name: "round_complete", at: 1_700_000_000_000, props: { correct: 7, total: 10 } }],
    });
  });

  it("leave 는 타이머를 기다리지 않고 바로 보낸다", async () => {
    const t = setup("granted");
    t.usage.track("share_click");
    t.usage.leave();
    for (let i = 0; i < 10; i += 1) await Promise.resolve();
    expect(t.fetchFn).toHaveBeenCalledTimes(1);
    t.usage.resume();
  });
});

describe("「안 보내기」로 바꾸면", () => {
  it("쌓인 대기열과 익명 번호를 지우고, 걸려 있던 보내기 타이머도 멈춘다", async () => {
    const t = setup("granted", async () => new Response(null, { status: 503 }));
    t.usage.track("round_start", { size: 10, newCount: 3, resumed: false });
    await t.settle();
    t.usage.track("question_answered", { index: 0, correct: true });
    expect(t.store.data.has(QUEUE_KEY)).toBe(true);
    expect(t.store.data.has(ANON_KEY)).toBe(true);
    expect(t.timers.size).toBe(1);
    const sentBefore = t.fetchFn.mock.calls.length;

    t.usage.setConsent("denied");
    expect(t.timers.size).toBe(0);
    expect(t.store.data.has(QUEUE_KEY)).toBe(false);
    expect(t.store.data.has(ANON_KEY)).toBe(false);
    expect(t.store.data.get(USAGE_CONSENT_KEY)).toBe("denied");
    t.usage.track("share_click");
    t.usage.leave();
    await t.settle();
    expect(t.fetchFn.mock.calls.length).toBe(sentBefore);
    expect(t.store.data.has(QUEUE_KEY)).toBe(false);
  });

  it("다시 「보내기」를 고르면 지운 것은 나가지 않고 새 익명 번호로 시작한다", async () => {
    const t = setup("granted", async () => new Response(null, { status: 503 }));
    t.usage.track("round_start", { size: 10, newCount: 3, resumed: false });
    await t.settle();
    const oldId = t.bodies()[0]?.anonId;
    t.usage.setConsent("denied");
    t.fetchFn.mockImplementation(async () => new Response(null, { status: 204 }));
    t.usage.setConsent("granted");
    t.usage.track("share_click");
    await t.settle();
    const last = t.bodies().at(-1);
    expect(last.events.map((e: { name: string }) => e.name)).toEqual(["share_click"]);
    expect(last.anonId).not.toBe(oldId);
  });

  it("날아가던 묶음이 끝나도 대기열을 다시 적지 않고, 남은 묶음을 이어 보내지 않는다", async () => {
    let answer: (res: Response) => void = () => undefined;
    const t = setup("granted", () => new Promise<Response>((resolve) => (answer = resolve)));
    for (let i = 0; i < 60; i += 1) t.usage.track("question_answered", { index: i % 10, correct: true });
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
