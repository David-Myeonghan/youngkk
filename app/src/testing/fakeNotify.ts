import type { NotifyDeps, ReminderContent, ReminderTrigger } from "../notify";

type Method = keyof NotifyDeps;

export interface FakeNotifyOptions {
  /** 지금 알림이 허용돼 있는지. */
  granted?: boolean;
  /** 권한 창에서 허용하는지. 없으면 거절. */
  grantsOnRequest?: boolean;
  /** 처음부터 우리 예약이 걸려 있는지. */
  scheduled?: boolean;
  /** 이 기기 호출이 던진다. 숫자면 그 횟수만큼 던지고 그다음부터는 된다. */
  fail?: Partial<Record<Method, true | number>>;
  /** schedule 이 오류 없이 끝나지만 예약 목록에는 아무것도 남지 않는다. */
  scheduleLeavesNothing?: boolean;
}

/** 시험용 가짜 기기 알림. 부른 순서(log)와 예약 목록(state)을 같이 준다. */
export function fakeNotify(opts: FakeNotifyOptions = {}) {
  const log: string[] = [];
  const state = {
    granted: opts.granted ?? false,
    live: opts.scheduled ? 1 : 0,
    schedules: [] as { content: ReminderContent; trigger: ReminderTrigger }[],
  };
  const failsLeft = new Map<Method, number>(Object.entries(opts.fail ?? {}).map(([k, v]) => [k as Method, v === true ? Infinity : v]));
  const step = (method: Method, name: string) => {
    log.push(name);
    const left = failsLeft.get(method) ?? 0;
    if (left > 0) {
      failsLeft.set(method, left - 1);
      throw new Error(`${method} 고장`);
    }
  };
  const deps: NotifyDeps = {
    async permissionGranted() {
      step("permissionGranted", "permission");
      return state.granted;
    },
    async requestPermission() {
      step("requestPermission", "request");
      state.granted = opts.grantsOnRequest ?? false;
      return state.granted;
    },
    async isScheduled() {
      step("isScheduled", "isScheduled");
      return state.live > 0;
    },
    async cancel() {
      step("cancel", "cancel");
      state.live = 0;
    },
    async schedule(content, trigger) {
      step("schedule", "schedule");
      state.schedules.push({ content, trigger });
      if (!opts.scheduleLeavesNothing) state.live += 1;
    },
  };
  return { deps, log, state };
}
