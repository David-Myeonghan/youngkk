import { describe, expect, it } from "vitest";
import { originOf } from "./navigation";

const ORIGIN = "https://quiz.example.com";

describe("originOf", () => {
  it("소문자로 맞추고 기본 포트와 끝 점을 지운다", () => {
    expect(originOf("HTTPS://Quiz.Example.COM:443/a?b#c")).toBe(ORIGIN);
    expect(originOf("http://quiz.example.com.:80/")).toBe("http://quiz.example.com");
    expect(originOf("http://localhost:8787/x")).toBe("http://localhost:8787");
  });

  it("포트 65535 는 허용 범위의 끝이라 출처가 나온다", () => {
    expect(originOf("https://quiz.example.com:65535")).toBe("https://quiz.example.com:65535");
  });

  it.each([
    "about:blank",
    "mailto:a@b.com",
    "tel:+8210",
    "javascript:alert(1)",
    "",
    "not a url",
    "https://",
    "https://a b.com",
    "https://origin.com\\@evil.com",
    "https://user:pw@quiz.example.com/",
    " https://quiz.example.com/",
    "https:\\\\quiz.example.com",
    "https://quiz.example.com:65536",
    "myapp://quiz.example.com",
  ])("%j 는 출처가 없다", (url) => {
    expect(originOf(url)).toBeNull();
  });
});
