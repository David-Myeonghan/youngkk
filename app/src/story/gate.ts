import { isWordId } from "../../../registry/word-rules";
import { isSameOrigin, originOf } from "../navigation";

/** 단어 하나의 「단어 이야기」 주소. 웹이 그 단어를 서버에서 그린 페이지다. */
export const storyUrl = (webOrigin: string, wordId: string): string => `${webOrigin}/w/${wordId}`;

/**
 * 웹뷰가 가려는 주소를 어떻게 할지.
 * load 는 이 화면에서 연다, close 는 화면을 닫는다, open-external 은 기기 브라우저로 보낸다, ignore 는 아무것도 안 한다.
 */
export type StoryNav = "load" | "close" | "open-external" | "ignore";

/** 주소 전체에서 경로가 `/w/<한 마디>` 이거나 `/w/<한 마디>/` 인 것. 쿼리 · 해시는 뒤에 와도 된다. */
const WORD_PAGE = /^https?:\/\/[^/?#]*\/w\/([^/?#]+)\/?(?:[?#]|$)/i;

/**
 * 같은 출처의 단어 페이지(`/w/<아이디>`, 끝 슬래시는 있어도 된다)만 연다.
 * 같은 출처의 다른 경로(홈 · 처리방침 · 문의 …)는 화면을 닫는다 — 열면 웹 퀴즈가 앱 안에서 돌기 시작한다.
 * 출처가 다른 http(s) 는 기기 브라우저로, 그 밖(mailto: · javascript: · 사용자 정보가 든 주소 …)은 버린다.
 */
export function decideStoryNavigation(url: string, webOrigin: string): StoryNav {
  if (originOf(url) === null) return "ignore";
  if (!isSameOrigin(url, webOrigin)) return "open-external";
  const id = WORD_PAGE.exec(url)?.[1];
  return id !== undefined && isWordId(id) ? "load" : "close";
}
