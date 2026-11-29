import { describe, expect, it } from "vitest";
import { FIRST_LOAD, nextPhase, STORY_COPY, STORY_LOAD_TIMEOUT_MS, storyNotice, type StoryEvent, type StoryPhase } from "./model";

const requested: StoryPhase = { kind: "loading", requested: true };
const shown: StoryPhase = { kind: "shown" };
const network: StoryPhase = { kind: "failed", failure: "network" };
const http: StoryPhase = { kind: "failed", failure: "http" };

describe("nextPhase", () => {
  it("처음은 뜨는 중이고 아직 요청 전이다", () => {
    expect(FIRST_LOAD).toEqual({ kind: "loading", requested: false });
  });

  it("요청이 시작되면 그때부터 기다린다", () => {
    expect(nextPhase(FIRST_LOAD, "requested")).toEqual(requested);
  });

  it.each([FIRST_LOAD, requested])("뜨는 중(%j)에 다 읽으면 보인다", (from) => {
    expect(nextPhase(from, "loaded")).toEqual(shown);
  });

  it("요청 뒤 시간이 다 되면 연결 실패다 (뜻: 늦은 페이지를 끝없이 기다리면 잡힘)", () => {
    expect(nextPhase(requested, "timed-out")).toEqual(network);
  });

  // 웹 엔진의 프로세스가 처음 뜨는 데 시뮬레이터에서 9초가 걸린 적이 있다. 그건 연결 문제가 아니다.
  it("요청 전의 시간 초과는 실패가 아니다 (뜻: 엔진이 뜨는 시간을 망 탓으로 돌리면 잡힘)", () => {
    expect(nextPhase(FIRST_LOAD, "timed-out")).toEqual(FIRST_LOAD);
  });

  it("보인 뒤의 요청(다른 단어 페이지로 이동)은 화면을 다시 가리지 않는다", () => {
    expect(nextPhase(shown, "requested")).toEqual(shown);
  });

  it("이미 보이는데 늦게 온 시간 초과는 무시한다 (뜻: 읽은 페이지를 안내로 덮으면 잡힘)", () => {
    expect(nextPhase(shown, "timed-out")).toEqual(shown);
  });

  it.each([
    [FIRST_LOAD, "network-error", network],
    [requested, "network-error", network],
    [requested, "http-error", http],
    [shown, "network-error", network],
    [shown, "http-error", http],
  ] as const)("%j 에서 %s 면 %j", (from, event, to) => {
    expect(nextPhase(from, event)).toEqual(to);
  });

  // iOS 는 404 응답에 onHttpError 를 부른 뒤 그 오류 페이지를 다 읽었다고 onLoad 도 부른다.
  it("HTTP 오류 뒤에 온 다 읽음은 안내를 걷지 않는다 (뜻: 404 페이지를 그대로 보이면 잡힘)", () => {
    expect(nextPhase(http, "loaded")).toEqual(http);
  });

  it.each(["requested", "loaded", "network-error", "http-error", "timed-out"] as const satisfies readonly StoryEvent[])(
    "실패한 뒤에는 %s 가 와도 처음 실패가 남는다",
    (event) => {
      expect(nextPhase(network, event)).toEqual(network);
      expect(nextPhase(http, event)).toEqual(http);
    },
  );
});

describe("storyNotice", () => {
  it("연결 실패는 「연결 후 다시」", () => {
    expect(storyNotice("network")).toEqual({ title: "연결 후 다시", body: "인터넷에 연결되면 단어 이야기를 볼 수 있어요." });
  });

  it("HTTP 오류는 열지 못했다는 안내 (뜻: 두 실패의 글이 바뀌면 잡힘)", () => {
    expect(storyNotice("http")).toEqual({ title: "이야기를 열지 못했어요", body: "잠시 뒤에 다시 열어 주세요." });
  });
});

describe("STORY_COPY", () => {
  it("단어 카드 · 단어 상세의 버튼 글", () => {
    expect(STORY_COPY).toEqual({ more: "더 보기" });
  });

  it("받기 제한은 요청부터 8초 (단어 받기와 같은 길이)", () => {
    expect(STORY_LOAD_TIMEOUT_MS).toBe(8_000);
  });
});
