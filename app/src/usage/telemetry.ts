import type { EventName } from "../../../quiz-core/events";
import type { KeyValue } from "../../../quiz-state/progress";
import { ANON_KEY, getAnonId } from "../../../telemetry/anonId";
import { createTelemetry, type Telemetry } from "../../../telemetry/events";
import { QUEUE_KEY, type PropValue } from "../../../telemetry/queue";
import { loadUsageConsent, loadUsageGrantedAt, roundTrackable, saveUsageConsent, type UsageConsent } from "../consent/usage";

interface UsageDeps<Timer> {
  store: KeyValue;
  fetchFn: typeof fetch;
  /** 이벤트 API 의 절대 주소. 보내는 쪽이 끝에 /events 를 붙인다. */
  apiBase: string;
  appVersion: string;
  /** 익명 번호를 만들 무작위 값. */
  newId: () => string;
  now(): number;
  setTimer: (fn: () => void, ms: number) => Timer;
  clearTimer: (id: Timer) => void;
}

/** 한 판에 묶인 이벤트. 그 판이 「보내기」 뒤에 시작했을 때만 나간다. 실험 노출도 판에 묶는다 — 완주와 같은 거름을 거쳐야 노출 수와 완주 수가 같은 사람들로 세진다. */
type RoundEvent = "round_start" | "question_answered" | "round_complete" | "share_click" | "share_done" | "experiment_exposure";

export interface Usage {
  /** 판에 묶이지 않은 이벤트(app_open). */
  track(name: Exclude<EventName, RoundEvent>, props?: Record<string, PropValue>): void;
  /** 판에 묶인 이벤트. roundStartedAt 은 그 판의 startedAt 이다. */
  trackRound(roundStartedAt: number, name: RoundEvent, props?: Record<string, PropValue>): void;
  setConsent(value: "granted" | "denied"): void;
  consent(): UsageConsent;
  /** 앱이 뒤로 갈 때. 쌓인 것을 기다리지 않고 바로 보낸다. */
  leave(): void;
}

/** 동의한 동안만 사는 보내기 한 벌. 닫으면 저장소 · 망 · 타이머에 더는 손대지 않는다. */
interface Session {
  telemetry: Telemetry;
  close(): void;
}

/**
 * 웹과 같은 대기열 · 보내기(createTelemetry)를 동의로 감싼다. 동의(granted)가 아니면 track 은 아무것도 하지 않는다:
 * 대기열에 넣지도, 익명 번호를 만들지도, 타이머를 걸지도 않는다. 판에 묶인 이벤트는 그 판이 「보내기」를 고른 뒤에
 * 시작했을 때만 보낸다(roundTrackable). 고르기 전에 시작한 판은 끝까지 한 건도 나가지 않는다.
 *
 * 공용 대기열은 읽은 이벤트를 메모리에도 들고 있고, 날아가던 묶음이 끝나면 남은 것을 저장소에 다시 적고 다음 묶음을 보낸다.
 * 그래서 「안 보내기」로 바꿀 때는 그 한 벌을 통째로 닫는다(저장소 · fetch · 타이머를 막는다). 다음 「보내기」는 빈 대기열과
 * 새 익명 번호로 새 한 벌을 연다. 그래야 거절하기 전에 쌓였던 것이 나중에 나가지 않는다.
 */
export function createUsage<Timer>(deps: UsageDeps<Timer>): Usage {
  const open = (): Session => {
    let alive = true;
    // 공용 보내기에는 표만 건네고 진짜 타이머는 여기서 쥔다. 닫을 때 걸려 있는 것을 모두 멈추기 위해서다.
    const timers = new Map<unknown, Timer>();
    const store: KeyValue = {
      get: (key) => (alive ? deps.store.get(key) : null),
      set: (key, value) => {
        if (alive) deps.store.set(key, value);
      },
      remove: (key) => {
        if (alive) deps.store.remove(key);
      },
    };
    const telemetry = createTelemetry({
      store,
      anonId: () => getAnonId(store, deps.newId),
      fetchFn: (input, init) => (alive ? deps.fetchFn(input, init) : Promise.reject(new Error("사용 기록 보내기를 껐어요"))),
      getApi: () => deps.apiBase,
      getHost: () => ({ host: "app", appVersion: deps.appVersion }),
      setTimer: (fn, ms) => {
        const token = Symbol("usage-timer");
        timers.set(
          token,
          deps.setTimer(() => {
            timers.delete(token);
            fn();
          }, ms),
        );
        return token;
      },
      clearTimer: (token) => {
        const id = timers.get(token);
        if (id === undefined) return;
        timers.delete(token);
        deps.clearTimer(id);
      },
      now: () => deps.now(),
    });
    return {
      telemetry,
      close: () => {
        alive = false;
        for (const id of timers.values()) deps.clearTimer(id);
        timers.clear();
      },
    };
  };

  let consent = loadUsageConsent(deps.store);
  let grantedAt = loadUsageGrantedAt(deps.store);
  let session: Session | null = consent === "granted" ? open() : null;

  /** 대기열과 익명 번호를 지운다. 거절할 때도, 새로 「보내기」를 고를 때도(전에 지우다 실패했거나 앱이 중간에 꺼졌어도 빈 대기열 · 새 번호로) 부른다. */
  const forgetQueueAndId = () => {
    for (const key of [QUEUE_KEY, ANON_KEY]) {
      try {
        deps.store.remove(key);
      } catch {
        // 지우기가 막힌 저장소. 거절이면 한 벌이 이미 닫혀서 더 쌓이지도 나가지도 않는다.
      }
    }
  };

  return {
    track(name, props) {
      session?.telemetry.track(name, props);
    },
    trackRound(roundStartedAt, name, props) {
      if (!roundTrackable(roundStartedAt, grantedAt)) return;
      session?.telemetry.track(name, props);
    },
    setConsent(value) {
      // 이미 granted 면 고른 시각을 옮기지 않는다(옮기면 진행 중인 판이 중간부터 조용해진다).
      if (value === "granted" && consent === "granted") return;
      if (value === "granted") {
        const now = deps.now();
        forgetQueueAndId();
        saveUsageConsent(deps.store, value, now);
        consent = value;
        grantedAt = now;
        session = open();
        return;
      }
      saveUsageConsent(deps.store, value, deps.now());
      consent = value;
      grantedAt = null;
      session?.close();
      session = null;
      forgetQueueAndId();
    },
    consent: () => consent,
    leave() {
      session?.telemetry.leave();
    },
  };
}
