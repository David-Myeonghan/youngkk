import { describe, expect, it } from "vitest";
import { PRIVACY_CONTACT } from "../../../tools/privacy/contact";
import { SETTINGS_COPY, mailtoUrl, privacyUrl } from "./model";

describe("설정", () => {
  it("개인정보 처리방침은 웹 출처의 /privacy/ (웹 홈의 링크와 같은 곳)", () => {
    expect(privacyUrl("https://quiz.example.com")).toBe("https://quiz.example.com/privacy/");
  });

  it("문의는 문의처로 메일을 쓴다", () => {
    expect(mailtoUrl(PRIVACY_CONTACT)).toBe(`mailto:${PRIVACY_CONTACT}`);
    expect(mailtoUrl("a@b.example")).toBe("mailto:a@b.example");
  });

  it("줄 글", () => {
    expect(SETTINGS_COPY).toEqual({
      title: "설정",
      privacy: "개인정보 처리방침",
      contact: "문의",
      contactHint: "메일 앱을 열어요",
      version: "앱 버전",
      usage: "사용 기록 보내기",
    });
  });
});
