import { describe, expect, it } from "vitest";
import { APP_STORE, STORE_LINK, landing } from "./landing";

describe("landing — 웹 루트의 앱 소개", () => {
  it("퀴즈 없이 앱 소개 · 처리방침 · 문의 링크", () => {
    const page = landing(undefined);
    expect(page.title).toBe("모래");
    expect(page.lead).toBe("요즘 말, 얼마나 알아요?");
    expect(page.body).toBe("요즘 말 퀴즈는 앱에서 풀어요.");
    expect(page.friend).toBeNull();
    expect(page.links).toEqual([
      { href: "/privacy/", text: "개인정보 처리방침" },
      { href: "/support", text: "문의" },
    ]);
  });

  it("앱이 스토어에 나와 App Store 링크를 건다", () => {
    expect(APP_STORE.live).toBe(true);
    expect(STORE_LINK).toEqual({ href: "https://apps.apple.com/kr/app/id6842565038", text: "App Store에서 받기" });
    // 소개 페이지와 단어 페이지가 같은 줄을 쓴다
    expect(landing(undefined).store).toBe(STORE_LINK);
  });

  it("결과 공유 링크(?r=0~10)로 오면 친구 점수 한 줄", () => {
    expect(landing("7").friend).toBe("친구가 10문제 중 7개 맞혔어요. 나는 몇 개 알까요?");
    expect(landing("0").friend).toBe("친구가 10문제 중 0개 맞혔어요. 나는 몇 개 알까요?");
    expect(landing("10").friend).toBe("친구가 10문제 중 10개 맞혔어요. 나는 몇 개 알까요?");
  });

  it("점수 모양이 아니면 친구 줄이 없다", () => {
    for (const r of ["11", "-1", "07", "3.5", "", "abc", "<b>1</b>"]) expect(landing(r).friend).toBeNull();
    expect(landing(["3", "4"]).friend).toBeNull();
  });
});
