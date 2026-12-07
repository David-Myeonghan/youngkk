import { afterEach, describe, expect, it, vi } from "vitest";
import { CAPTURE_TIMEOUT_MS, cardShareContent, fileUrl, shareCompleted, shareContentFor, shareText, shareWithCard, type ShareContent } from "./share";

describe("shareContentFor", () => {
  it("iOS: 글은 message, 주소는 url 로 넘긴다 (필드 매핑이 바뀌면 잡힘)", () => {
    const pieces = { title: "뭔말이야", text: "7점 — 요즘 말 중급자", url: "https://q.example/?r=7" };
    expect(shareContentFor(pieces, "ios")).toEqual({ title: "뭔말이야", message: "7점 — 요즘 말 중급자", url: "https://q.example/?r=7" });
  });

  it("Android: 주소는 따로 못 보내니 글 끝에 붙인다", () => {
    const pieces = { title: "뭔말이야", text: "7점 — 요즘 말 중급자", url: "https://q.example/?r=7" };
    expect(shareContentFor(pieces, "android")).toEqual({ title: "뭔말이야", message: "7점 — 요즘 말 중급자 https://q.example/?r=7" });
  });

  it("글만 있으면 글만 message 가 된다 (주소를 늘 붙이면 잡힘)", () => {
    expect(shareContentFor({ text: "3점" }, "ios")).toEqual({ message: "3점" });
    expect(shareContentFor({ text: "3점" }, "android")).toEqual({ message: "3점" });
  });

  it("주소만 있으면 iOS 는 url, Android 는 message (빈 message 를 지어내면 잡힘)", () => {
    expect(shareContentFor({ url: "https://q.example/" }, "ios")).toEqual({ url: "https://q.example/" });
    expect(shareContentFor({ url: "https://q.example/" }, "android")).toEqual({ message: "https://q.example/" });
  });
});

describe("shareCompleted", () => {
  it("사용자가 닫으면(dismissedAction) 거짓, 그 밖은 참 (닫기를 완료로 보면 잡힘)", () => {
    expect(shareCompleted("dismissedAction", "dismissedAction")).toBe(false);
    expect(shareCompleted("sharedAction", "dismissedAction")).toBe(true);
  });

  it("Android 처럼 늘 sharedAction 만 오면 참", () => {
    expect(shareCompleted("sharedAction", "dismissedAction")).toBe(true);
  });
});

describe("fileUrl", () => {
  it("iOS 의 찍은 파일 경로(/…)에 file:// 를 붙인다", () => {
    expect(fileUrl("/private/var/tmp/ReactNative/a.png")).toBe("file:///private/var/tmp/ReactNative/a.png");
  });

  it("이미 주소면 그대로 (Android 는 file:// 로 준다)", () => {
    expect(fileUrl("file:///data/x.png")).toBe("file:///data/x.png");
  });
});

describe("cardShareContent", () => {
  it("그림이 url 자리를 쓰므로 웹 주소는 글 끝에 붙인다 (주소가 빠지면 잡힘)", () => {
    const pieces = { title: "뭔말이야", text: "7점 — 요즘 말 중급자", url: "https://q.example/?r=7" };
    expect(cardShareContent(pieces, "file:///tmp/card.png")).toEqual({
      title: "뭔말이야",
      message: "7점 — 요즘 말 중급자 https://q.example/?r=7",
      url: "file:///tmp/card.png",
    });
  });

  it("글만 있으면 글 그대로", () => {
    expect(cardShareContent({ text: "3점" }, "file:///tmp/card.png")).toEqual({ message: "3점", url: "file:///tmp/card.png" });
  });
});

const PIECES = { title: "뭔말이야", text: "7점 — 요즘 말 중급자", url: "https://q.example/?r=7" };
const DISMISSED = "dismissedAction";

/** 공유 창 흉내: 받은 내용을 적어 두고, 차례대로 정한 결과를 돌려준다. */
function fakeOpen(...results: Array<string | Error>) {
  const calls: ShareContent[] = [];
  const open = (content: ShareContent): Promise<{ action: string }> => {
    calls.push(content);
    const next = results.shift() ?? "sharedAction";
    return next instanceof Error ? Promise.reject(next) : Promise.resolve({ action: next });
  };
  return { calls, open };
}

describe("shareText", () => {
  it("글과 주소를 플랫폼 모양으로 한 번 넘기고, 보냈으면 completed: true", async () => {
    for (const platform of ["ios", "android"]) {
      const { calls, open } = fakeOpen("sharedAction");
      expect(await shareText(PIECES, { platform, open, dismissedAction: DISMISSED })).toEqual({ completed: true });
      expect(calls).toEqual([shareContentFor(PIECES, platform)]);
    }
  });

  it("닫으면 completed: false (shareCompleted 의 판정)", async () => {
    const { open } = fakeOpen(DISMISSED);
    expect(await shareText(PIECES, { platform: "ios", open, dismissedAction: DISMISSED })).toEqual({ completed: false });
  });

  it("창이 거절되거나 동기로 던져도 던지지 않고 completed: false", async () => {
    const { open } = fakeOpen(new Error("no sheet"));
    expect(await shareText(PIECES, { platform: "ios", open, dismissedAction: DISMISSED })).toEqual({ completed: false });
    const throwing = (): Promise<{ action: string }> => {
      throw new Error("no module");
    };
    expect(await shareText(PIECES, { platform: "ios", open: throwing, dismissedAction: DISMISSED })).toEqual({ completed: false });
  });
});

describe("shareWithCard", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("찍은 파일이 있으면 그림과 글을 한 번에 넘기고 withImage: true", async () => {
    const { calls, open } = fakeOpen("sharedAction");
    const result = await shareWithCard(() => Promise.resolve("/tmp/card.png"), PIECES, { platform: "ios", open, dismissedAction: DISMISSED });
    expect(result).toEqual({ completed: true, withImage: true });
    expect(calls).toEqual([cardShareContent(PIECES, "file:///tmp/card.png")]);
  });

  it("그림과 함께 연 창을 닫으면 completed: false (지금의 닫기 규칙 그대로)", async () => {
    const { open } = fakeOpen(DISMISSED);
    const result = await shareWithCard(() => Promise.resolve("/tmp/card.png"), PIECES, { platform: "ios", open, dismissedAction: DISMISSED });
    expect(result).toEqual({ completed: false, withImage: true });
  });

  it("찍기가 null 이면 지금처럼 글만 공유한다", async () => {
    const { calls, open } = fakeOpen("sharedAction");
    const result = await shareWithCard(() => Promise.resolve(null), PIECES, { platform: "ios", open, dismissedAction: DISMISSED });
    expect(result).toEqual({ completed: true, withImage: false });
    expect(calls).toEqual([shareContentFor(PIECES, "ios")]);
  });

  it("찍기가 던져도 글만 공유한다 (버튼이 실패로 끝나지 않는다)", async () => {
    const { calls, open } = fakeOpen(DISMISSED);
    const result = await shareWithCard(() => Promise.reject(new Error("zero size")), PIECES, { platform: "ios", open, dismissedAction: DISMISSED });
    expect(result).toEqual({ completed: false, withImage: false });
    expect(calls).toEqual([shareContentFor(PIECES, "ios")]);
  });

  it("찍기가 동기로 던져도 글만 공유한다", async () => {
    const { calls, open } = fakeOpen("sharedAction");
    const capture = (): Promise<string | null> => {
      throw new Error("no native module");
    };
    const result = await shareWithCard(capture, PIECES, { platform: "ios", open, dismissedAction: DISMISSED });
    expect(result).toEqual({ completed: true, withImage: false });
    expect(calls).toHaveLength(1);
  });

  it("찍기가 정한 시간 안에 끝나지 않으면 기다리지 않고 글만 공유하고, 늦게 온 파일은 지운다", async () => {
    vi.useFakeTimers();
    const { calls, open } = fakeOpen("sharedAction");
    const released: string[] = [];
    let finishCapture: (path: string) => void = () => {};
    const capture = () => new Promise<string | null>((resolve) => (finishCapture = resolve));
    const pending = shareWithCard(capture, PIECES, { platform: "ios", open, dismissedAction: DISMISSED, release: (p) => released.push(p) });
    await vi.advanceTimersByTimeAsync(CAPTURE_TIMEOUT_MS - 1);
    expect(calls).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(1);
    expect(await pending).toEqual({ completed: true, withImage: false });
    expect(calls).toEqual([shareContentFor(PIECES, "ios")]);
    finishCapture("/tmp/late.png");
    await vi.runAllTimersAsync();
    expect(released).toEqual(["/tmp/late.png"]);
  });

  it("그림을 넣은 창이 열리지 못하면 글만으로 한 번 더 연다", async () => {
    const { calls, open } = fakeOpen(new Error("bad file"), "sharedAction");
    const result = await shareWithCard(() => Promise.resolve("/tmp/card.png"), PIECES, { platform: "ios", open, dismissedAction: DISMISSED });
    expect(result).toEqual({ completed: true, withImage: false });
    expect(calls).toEqual([cardShareContent(PIECES, "file:///tmp/card.png"), shareContentFor(PIECES, "ios")]);
  });

  it("글만으로도 창을 못 열면 completed: false 로 끝난다 (지금처럼)", async () => {
    const { open } = fakeOpen(new Error("no sheet"));
    const result = await shareWithCard(() => Promise.resolve(null), PIECES, { platform: "ios", open, dismissedAction: DISMISSED });
    expect(result).toEqual({ completed: false, withImage: false });
  });

  it("공유가 끝나면(닫아도, 실패해도) 찍은 파일을 지운다", async () => {
    for (const outcome of ["sharedAction", DISMISSED, new Error("x")]) {
      const released: string[] = [];
      const { open } = fakeOpen(outcome, "sharedAction");
      await shareWithCard(() => Promise.resolve("/tmp/card.png"), PIECES, { platform: "ios", open, dismissedAction: DISMISSED, release: (p) => released.push(p) });
      expect(released).toEqual(["/tmp/card.png"]);
    }
  });

  it("글만 길은 shareText 와 같은 내용 · 같은 판정이다 (단어 공유와 결과 공유가 갈라지면 잡힘)", async () => {
    for (const outcome of ["sharedAction", DISMISSED, new Error("x")]) {
      const card = fakeOpen(outcome);
      const text = fakeOpen(outcome);
      const viaCard = await shareWithCard(() => Promise.resolve(null), PIECES, { platform: "ios", open: card.open, dismissedAction: DISMISSED });
      const viaText = await shareText(PIECES, { platform: "ios", open: text.open, dismissedAction: DISMISSED });
      expect(card.calls).toEqual(text.calls);
      expect(viaCard).toEqual({ ...viaText, withImage: false });
    }
  });

  it("Android 는 공유 창이 파일을 받지 않아 찍지 않고 글만 공유한다", async () => {
    const { calls, open } = fakeOpen("sharedAction");
    const capture = vi.fn(() => Promise.resolve("file:///data/card.png"));
    const result = await shareWithCard(capture, PIECES, { platform: "android", open, dismissedAction: DISMISSED });
    expect(capture).not.toHaveBeenCalled();
    expect(result).toEqual({ completed: true, withImage: false });
    expect(calls).toEqual([shareContentFor(PIECES, "android")]);
  });
});
