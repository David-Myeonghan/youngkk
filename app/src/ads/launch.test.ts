import { describe, expect, it, vi } from "vitest";
import { createConsentGate, type ConsentDeps, type ConsentGate, type ConsentOutcome } from "../adsConsent";
import { createAdsLaunch, waitUntilActive, type AppActivity } from "./launch";

const facts = { canRequestAds: true, gdprApplies: false, purposeOneConsented: false, selectedPersonalised: false };

/** 손으로 푸는 약속. 홈이 언제 떴는지, 추적 창에 언제 답했는지를 시험이 정한다. */
function manual<T>() {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

/** 약속이 지금까지 풀렸는지. 대기 중인 일을 다 돌린 뒤에 본다. */
async function settled(promise: Promise<unknown>): Promise<boolean> {
  let done = false;
  void promise.then(() => {
    done = true;
  });
  await new Promise((resolve) => setTimeout(resolve, 0));
  return done;
}

function gateFrom(overrides: Partial<ConsentDeps> = {}) {
  const deps: ConsentDeps = {
    gather: vi.fn(async () => facts),
    requestTracking: vi.fn(async () => true),
    initialize: vi.fn(async () => undefined),
    ...overrides,
  };
  return { deps, gate: createConsentGate(deps) };
}

describe("createAdsLaunch — 홈이 뜬 뒤에 한 번", () => {
  it("홈이 뜨기 전에는 동의 흐름을 부르지 않는다 (뜻: 앱을 켜자마자 광고 쪽이 돌면 잡힘)", async () => {
    const home = manual<void>();
    const gate = vi.fn<ConsentGate>(async () => ({ ok: true, nonPersonalized: false }));
    createAdsLaunch({ gate, whenHomeShown: home.promise });
    await settled(Promise.resolve());
    expect(gate).not.toHaveBeenCalled();
    home.resolve();
    await settled(home.promise);
    expect(gate).toHaveBeenCalledTimes(1);
  });

  it("ready 를 두 번 불러도 동의 흐름은 한 번이고 같은 답이다 (뜻: 결과 화면마다 다시 물으면 잡힘)", async () => {
    const { gate, deps } = gateFrom();
    const launch = createAdsLaunch({ gate, whenHomeShown: Promise.resolve() });
    const [a, b] = await Promise.all([launch.ready(), launch.ready()]);
    expect(await launch.ready()).toEqual(a);
    expect(a).toEqual(b);
    expect(deps.gather).toHaveBeenCalledTimes(1);
    expect(deps.requestTracking).toHaveBeenCalledTimes(1);
    expect(deps.initialize).toHaveBeenCalledTimes(1);
  });

  it("동의 흐름이 「요청 불가」로 끝나도 ready 를 다시 불러 흐름을 또 돌리지 않는다 (뜻: 결과 화면을 열 때마다 동의 정보 · 추적 창이 다시 돌면 잡힘)", async () => {
    const gate = vi.fn<ConsentGate>(async () => ({ ok: false }));
    const launch = createAdsLaunch({ gate, whenHomeShown: Promise.resolve() });
    expect(await launch.ready()).toEqual({ ok: false });
    expect(await launch.ready()).toEqual({ ok: false });
    expect(gate).toHaveBeenCalledTimes(1);
  });

  it("추적을 거절하면 맞춤 아닌 광고만 요청한다 (뜻: 거절을 무시하고 맞춤으로 요청하면 잡힘)", async () => {
    const { gate } = gateFrom({ requestTracking: async () => false });
    const launch = createAdsLaunch({ gate, whenHomeShown: Promise.resolve() });
    expect(await launch.ready()).toEqual({ ok: true, nonPersonalized: true });
  });

  it("동의 정보 단계가 던지면 배너가 없고, 추적 창은 묻지 않은 채 끝난 것으로 본다 (뜻: 실패를 열림으로 처리하거나 카드를 영영 막으면 잡힘)", async () => {
    const { gate, deps } = gateFrom({
      gather: async () => {
        throw new Error("ump");
      },
    });
    const launch = createAdsLaunch({ gate, whenHomeShown: Promise.resolve() });
    expect(await launch.ready()).toEqual({ ok: false });
    expect(deps.requestTracking).not.toHaveBeenCalled();
    expect(await settled(launch.trackingAnswered())).toBe(true);
  });
});

describe("createAdsLaunch — trackingAnswered (사용 기록 카드가 기다리는 것)", () => {
  it("홈이 뜨기 전에는 풀리지 않는다 (뜻: 카드가 추적 창보다 먼저 보이면 잡힘)", async () => {
    const home = manual<void>();
    const { gate } = gateFrom();
    const launch = createAdsLaunch({ gate, whenHomeShown: home.promise });
    expect(await settled(launch.trackingAnswered())).toBe(false);
  });

  it("추적 창에 답하기 전에는 풀리지 않고, 답하면 초기화를 기다리지 않고 풀린다 (뜻: 카드가 창 밑에 깔리거나 초기화 30초를 기다리면 잡힘)", async () => {
    const answer = manual<boolean>();
    const init = manual<void>();
    const { gate } = gateFrom({ requestTracking: () => answer.promise, initialize: () => init.promise });
    const launch = createAdsLaunch({ gate, whenHomeShown: Promise.resolve() });
    expect(await settled(launch.trackingAnswered())).toBe(false);
    answer.resolve(true);
    expect(await settled(launch.trackingAnswered())).toBe(true);
    expect(await settled(launch.ready())).toBe(false);
    init.resolve();
    expect(await launch.ready()).toEqual({ ok: true, nonPersonalized: false });
  });

  it("물을 수 없을 때(iOS 가 아님)도 풀린다", async () => {
    const { gate } = gateFrom({ requestTracking: undefined });
    const launch = createAdsLaunch({ gate, whenHomeShown: Promise.resolve() });
    await launch.ready();
    expect(await settled(launch.trackingAnswered())).toBe(true);
  });

  it("광고를 요청할 수 없는 동의 상태면 묻지 않고 풀린다", async () => {
    const { gate, deps } = gateFrom({ gather: async () => ({ ...facts, canRequestAds: false }) });
    const launch = createAdsLaunch({ gate, whenHomeShown: Promise.resolve() });
    expect(await launch.ready()).toEqual({ ok: false });
    expect(deps.requestTracking).not.toHaveBeenCalled();
    expect(await settled(launch.trackingAnswered())).toBe(true);
  });

  it("동의 흐름이 추적 신호를 주지 않고 끝나도 풀린다 (뜻: 카드가 영영 안 보이면 잡힘)", async () => {
    const outcome: ConsentOutcome = { ok: false };
    const launch = createAdsLaunch({ gate: async () => outcome, whenHomeShown: Promise.resolve() });
    expect(await launch.ready()).toBe(outcome);
    expect(await settled(launch.trackingAnswered())).toBe(true);
  });
});

describe("waitUntilActive — 추적 창은 앱이 앞에 있을 때만 뜬다", () => {
  function activity(initial: string) {
    let state = initial;
    const listeners = new Set<(next: string) => void>();
    const source: AppActivity = {
      current: () => state,
      onChange(listener) {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
    };
    const move = (next: string) => {
      state = next;
      for (const listener of [...listeners]) listener(next);
    };
    return { source, move, listening: () => listeners.size };
  }

  it("이미 앞에 있으면 바로 풀린다", async () => {
    expect(await settled(waitUntilActive(activity("active").source))).toBe(true);
  });

  it("뒤에 있으면 앞으로 올 때까지 기다리고, 그 뒤 듣기를 그만둔다 (뜻: 뒤에 있을 때 창을 청하면 잡힘)", async () => {
    const app = activity("background");
    const waiting = waitUntilActive(app.source);
    expect(await settled(waiting)).toBe(false);
    app.move("inactive");
    expect(await settled(waiting)).toBe(false);
    app.move("active");
    expect(await settled(waiting)).toBe(true);
    expect(app.listening()).toBe(0);
  });
});
