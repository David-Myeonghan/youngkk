import { describe, expect, it } from "vitest";
import { shareCompleted, shareContentFor } from "./share";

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
