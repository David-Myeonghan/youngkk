export const EVENT_NAMES = [
  "app_open",
  "round_start",
  "question_answered",
  "round_complete",
  "share_click",
  "share_done",
  "bridge_hello",
  "experiment_exposure",
  "share_open",
] as const;

export type EventName = (typeof EVENT_NAMES)[number];

/** 사용 기록 속성의 글자 값 한도(글자 수). 앱 · 웹이 보내기 전에(telemetry/events.ts), 서버가 받을 때(api/src/events.ts) 같은 값으로 거르고, arms 글(shareArms.ts)도 이 안에서 만든다. */
export const MAX_PROP_STRING = 200;
