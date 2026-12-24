// 결과 공유 링크로 소개 페이지를 연 기록(share_open). 웹이 보내는 기록은 이것 하나뿐이다.
// 주소에 실험 묶음(x=)이 꼴대로 붙어 있을 때만 한 건 보낸다. 번호는 열 때마다 새로 만들고 브라우저에 두지 않는다(쿠키 · 웹 저장소 없음).
// 서버는 다른 기록처럼 그 번호를 기록과 함께 저장하지만, 열 때마다 달라 같은 사람의 열림을 잇지 못한다.
// 서버가 그릴 때 세지 않고 브라우저에서 보내는 것은, 스크립트를 돌리지 않는 링크 미리보기 봇을 세지 않으려는 것이다.
import { armsFromParam } from "@yk/quiz-core/shareArms";
import { LOCALE } from "@yk/quiz-state/locale";
import { sendEvents } from "@yk/telemetry/send";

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
  void sendEvents(deps.fetchFn, "/api", { anonId: deps.newId(), locale: LOCALE, host: "browser" }, [
    { name: "share_open", at: deps.now(), props: { arms } },
  ]);
  return true;
}
