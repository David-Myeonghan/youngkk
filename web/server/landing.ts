// 웹 루트(/)의 글. 퀴즈는 앱에서만 풀고, 웹 루트는 앱을 소개한다(2026-12-08).
import { ROUND_SIZE } from "../../quiz-core/round";

const APP_STORE_ID = "6842565038";

/**
 * App Store 의 앱. live 가 false 면 링크와 Safari 스마트 앱 배너를 걸지 않는다(스토어에 없는 앱이면 없는 페이지로 간다).
 * 1.0.0 이 2026-12-14 한국 App Store 에 나와 true 다. 앱을 스토어에서 내리면 false 로 되돌린다.
 * 아이디는 app/eas.json 의 ascAppId 와 같다. 판매 국가가 한국뿐이라 주소에 /kr/ 을 넣는다: 지역 없는 주소는 404 였고(2026-12-16),
 * App Store 조회(itunes lookup)의 trackViewUrl 도 /kr/ 주소다.
 */
export const APP_STORE = { id: APP_STORE_ID, url: `https://apps.apple.com/kr/app/id${APP_STORE_ID}`, live: true } as const;

/**
 * 스토어 안내 한 줄. 소개 페이지(/)와 단어 페이지(/w/<id>) · 그 404 가 같이 쓴다.
 * 앱이 스토어에 나오기 전(live false)에는 href 가 null 이고 글만 보인다.
 */
export const STORE_LINK: { href: string | null; text: string } = APP_STORE.live
  ? { href: APP_STORE.url, text: "App Store에서 받기" }
  : { href: null, text: "곧 App Store에 나와요." };

/** 소개 페이지의 본문 한 줄. 배포 확인(web/smoke)이 루트가 이 페이지인지 이 글로 본다. */
export const LANDING_MARK = "요즘 말 퀴즈는 앱에서 풀어요.";

export interface Landing {
  title: string;
  lead: string;
  body: string;
  /** 결과 공유 링크(?r=<점수>)로 왔을 때 친구 점수 한 줄. 아니면 null. */
  friend: string | null;
  /** 스토어 안내. 앱이 스토어에 나오기 전에는 href 가 null 이다. */
  store: { href: string | null; text: string };
  links: { href: string; text: string }[];
}

/** 0 ~ ROUND_SIZE 의 정수 글자만 점수로 본다(앞자리 0 · 소수 · 여러 값은 아니다). */
function friendScore(r: string | string[] | undefined): number | null {
  if (typeof r !== "string" || !/^(0|[1-9]\d?)$/.test(r)) return null;
  const n = Number(r);
  return n <= ROUND_SIZE ? n : null;
}

/** r 은 주소의 ?r= 값이다(결과 화면 공유 주소가 붙인다). */
export function landing(r: string | string[] | undefined): Landing {
  const score = friendScore(r);
  return {
    title: "모래",
    lead: "요즘 말, 얼마나 알아요?",
    body: LANDING_MARK,
    friend: score === null ? null : `친구가 ${ROUND_SIZE}문제 중 ${score}개 맞혔어요. 나는 몇 개 알까요?`,
    store: STORE_LINK,
    links: [
      { href: "/privacy/", text: "개인정보 처리방침" },
      { href: "/support", text: "문의" },
    ],
  };
}
