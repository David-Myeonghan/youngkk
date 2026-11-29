import { describe, expect, it } from "vitest";
import { decideStoryNavigation, storyUrl } from "./gate";

const ORIGIN = "https://quiz.example.com";

describe("storyUrl", () => {
  it("웹 출처 뒤에 /w/<아이디> 를 붙인다", () => {
    expect(storyUrl(ORIGIN, "gat-saeng")).toBe("https://quiz.example.com/w/gat-saeng");
    expect(storyUrl("http://localhost:4183", "a1")).toBe("http://localhost:4183/w/a1");
  });

  it("만든 주소는 이 화면에서 연다 (뜻: 주소 모양과 판정이 어긋나면 잡힘)", () => {
    expect(decideStoryNavigation(storyUrl(ORIGIN, "gat-saeng"), ORIGIN)).toBe("load");
  });
});

describe("decideStoryNavigation", () => {
  it.each([
    "https://quiz.example.com/w/a",
    "https://quiz.example.com/w/gat-saeng",
    "https://quiz.example.com/w/gat-saeng/",
    "https://quiz.example.com/w/gat-saeng?from=app",
    "https://quiz.example.com/w/gat-saeng#examples",
    "HTTPS://QUIZ.EXAMPLE.COM:443/w/a",
  ])("같은 출처의 단어 페이지 %j 는 load", (url) => {
    expect(decideStoryNavigation(url, ORIGIN)).toBe("load");
  });

  it.each([
    ["홈(웹 퀴즈)", "https://quiz.example.com/"],
    ["출처만", "https://quiz.example.com"],
    ["결과 공유 주소", "https://quiz.example.com/?r=7"],
    ["처리방침", "https://quiz.example.com/privacy/"],
    ["문의", "https://quiz.example.com/support/"],
    ["아이디 없는 /w/", "https://quiz.example.com/w/"],
    ["/w", "https://quiz.example.com/w"],
    ["/w 로 시작하는 다른 경로", "https://quiz.example.com/words.ko-KR.json"],
    ["두 마디 아래", "https://quiz.example.com/w/a/b"],
    ["아이디 모양이 아님", "https://quiz.example.com/w/Gat_Saeng"],
    ["점 마디", "https://quiz.example.com/w/.."],
    ["api", "https://quiz.example.com/api/words"],
    ["쿼리에 든 /w/", "https://quiz.example.com/?next=/w/a"],
    ["다른 경로 아래의 /w/", "https://quiz.example.com/x/w/a"],
    ["해시에 든 /w/", "https://quiz.example.com/privacy/#/w/a"],
  ])("같은 출처의 %s 는 close (웹 퀴즈가 앱 안에서 열리지 않는다)", (_name, url) => {
    expect(decideStoryNavigation(url, ORIGIN)).toBe("close");
  });

  it.each([
    ["다른 도메인", "https://ko.wikipedia.org/wiki/x"],
    ["같은 이름의 http", "http://quiz.example.com/w/a"],
    ["다른 포트", "https://quiz.example.com:8443/w/a"],
    ["뒤에 붙인 호스트", "https://quiz.example.com.evil.com/w/a"],
  ])("%s 는 open-external", (_name, url) => {
    expect(decideStoryNavigation(url, ORIGIN)).toBe("open-external");
  });

  it.each([
    "mailto:privacy@mydav.dev",
    "tel:+8210",
    "javascript:alert(1)",
    "data:text/html,hi",
    "about:blank",
    "myapp://w/a",
    "",
    "https://",
    "https://quiz.example.com\\@evil.com/w/a",
  ])("%j 는 ignore", (url) => {
    expect(decideStoryNavigation(url, ORIGIN)).toBe("ignore");
  });

  // 사용자 정보가 든 주소는 출처를 믿을 수 없다. 우리 출처처럼 보여도, 다른 곳처럼 보여도 열지 않는다.
  it.each([
    "https://quiz.example.com@evil.com/w/a",
    "https://evil.com@quiz.example.com/w/a",
    "https://user:pw@quiz.example.com/w/a",
    "https://quiz.example.com@evil.com/",
  ])("사용자 정보로 속인 %j 는 ignore", (url) => {
    expect(decideStoryNavigation(url, ORIGIN)).toBe("ignore");
  });

  it("개발용 http 출처도 포트까지 같아야 load", () => {
    expect(decideStoryNavigation("http://localhost:4183/w/a", "http://localhost:4183")).toBe("load");
    expect(decideStoryNavigation("http://localhost:41830/w/a", "http://localhost:4183")).toBe("open-external");
  });
});
