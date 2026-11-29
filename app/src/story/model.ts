import { match, P } from "ts-pattern";

/** 단어 카드 · 단어 상세에서 「단어 이야기」를 여는 버튼. */
export const STORY_COPY = { more: "더 보기" } as const;

/**
 * 첫 페이지를 기다리는 한도. 요청이 시작된 때(onLoadStart)부터 센다. 단어 파일 받기(quiz-state 의 WORDS_TIMEOUT_MS)와
 * 같은 8초이지만, 그쪽은 화면 뒤의 받기이고 이쪽은 사람이 보고 있는 화면이 안내로 바뀌는 때라 따로 둔다.
 */
export const STORY_LOAD_TIMEOUT_MS = 8_000;

/** network 는 연결이 없거나 너무 느림, http 는 서버가 답했지만 오류(404 · 5xx). */
export type StoryFailure = "network" | "http";

/**
 * loading 의 requested 는 웹뷰가 요청을 보내기 시작했는지다. 그 전은 웹 엔진의 프로세스가 뜨는 시간이고(시뮬레이터에서
 * 처음 켤 때 9초가 걸린 적이 있다) 연결 상태와 상관이 없어서, 받기 제한은 요청이 시작된 뒤에만 센다.
 */
export type StoryPhase = { kind: "loading"; requested: boolean } | { kind: "shown" } | { kind: "failed"; failure: StoryFailure };

/**
 * 웹뷰 콜백과 타이머가 알려 주는 일. requested 는 onLoadStart, loaded 는 onLoad, network-error 는 onError,
 * http-error 는 onHttpError(메인 문서), timed-out 은 요청부터 STORY_LOAD_TIMEOUT_MS 가 지난 것.
 */
export type StoryEvent = "requested" | "loaded" | "network-error" | "http-error" | "timed-out";

export const FIRST_LOAD: StoryPhase = { kind: "loading", requested: false };

/**
 * 화면의 다음 상태. 실패하면 그대로 남는다 — 안내가 웹뷰를 걷어 내서 그 뒤 이벤트는 같은 시도의 뒷소식뿐이고,
 * iOS 는 404 페이지에도 onHttpError 뒤에 onLoad 를 부른다. 다시 시도는 FIRST_LOAD 로 새로 시작한다.
 */
export const nextPhase = (phase: StoryPhase, event: StoryEvent): StoryPhase =>
  match<[StoryPhase, StoryEvent], StoryPhase>([phase, event])
    .with([{ kind: "failed" }, P._], ([failed]) => failed)
    .with([P._, "network-error"], () => ({ kind: "failed", failure: "network" }))
    .with([P._, "http-error"], () => ({ kind: "failed", failure: "http" }))
    .with([{ kind: "loading" }, "requested"], () => ({ kind: "loading", requested: true }))
    .with([{ kind: "loading" }, "loaded"], () => ({ kind: "shown" }))
    .with([{ kind: "loading", requested: true }, "timed-out"], () => ({ kind: "failed", failure: "network" }))
    .with([{ kind: "loading", requested: false }, "timed-out"], ([waiting]) => waiting)
    .with([{ kind: "shown" }, P.union("requested", "loaded", "timed-out")], ([shown]) => shown)
    .exhaustive();

/** 실패 안내(Offline)의 제목과 본문. */
export const storyNotice = (failure: StoryFailure): { title: string; body: string } =>
  match(failure)
    .with("network", () => ({ title: "연결 후 다시", body: "인터넷에 연결되면 단어 이야기를 볼 수 있어요." }))
    .with("http", () => ({ title: "이야기를 열지 못했어요", body: "잠시 뒤에 다시 열어 주세요." }))
    .exhaustive();
