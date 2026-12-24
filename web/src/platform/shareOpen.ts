// 결과 공유 링크로 소개 페이지를 연 기록(share_open). 웹이 보내는 기록은 이것 하나뿐이다.
// 주소에 실험 묶음(x=)이 꼴대로 붙어 있을 때만 한 건 보낸다. 번호는 열 때마다 새로 만들고 어디에도 두지 않는다(쿠키 · 웹 저장소 없음).
// 페이지 캐시는 쿼리를 떼고 만든 것이라(server/edge-cache.ts) 서버가 아니라 브라우저에서 주소를 읽는다.
import { armsFromParam } from "@yk/quiz-core/shareArms";
import { LOCALE } from "@yk/quiz-state/locale";
import { buildBody, eventsUrl } from "@yk/telemetry/send";

export interface ShareOpenDeps {
  search: string;
  fetchFn: typeof fetch;
  newId: () => string;
  now: () => number;
}

/** 보냈으면 true. 주소에 x= 가 없거나 꼴이 틀리면 아무것도 보내지 않고 false. 보내기 실패는 다시 하지 않는다. */
export function sendShareOpen(deps: ShareOpenDeps): boolean {
  const arms = armsFromParam(new URLSearchParams(deps.search).get("x"));
  if (arms === null) return false;
  const body = buildBody({ anonId: deps.newId(), locale: LOCALE, host: "browser" }, [
    { name: "share_open", at: deps.now(), props: { arms } },
  ]);
  void deps
    .fetchFn(eventsUrl("/api"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
      referrerPolicy: "no-referrer",
    })
    .catch(() => undefined);
  return true;
}
