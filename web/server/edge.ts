// Worker 가 Next 앞뒤에서 하는 일: 깨진 주소 거르기, 미리 만든 HTML 의 캐시 머리말 고치기.
import { json } from "../../api/src/http";

/** 배포 뒤 바로 새 화면을 받게, 브라우저 · 중간 캐시 모두 매번 다시 묻게 한다. 정적 파일의 기본값과 같다. */
export const HTML_CACHE_CONTROL = "public, max-age=0, must-revalidate";

const S_MAXAGE = /(^|[\s,])s-maxage\s*=/i;

/** 경로의 퍼센트 인코딩이 깨졌으면 400 `{ code: "BAD_URL" }`, 아니면 null. */
export function rejectMalformedUrl(request: Request): Response | null {
  try {
    decodeURIComponent(new URL(request.url).pathname);
    return null;
  } catch {
    // Next 는 여기서 던져 500 을 낸다. 고칠 수 없는 요청이니 400 으로 끝낸다.
    return json("BAD_URL", 400);
  }
}

/** `text/html` 응답의 Cache-Control 에 `s-maxage` 가 있으면 HTML_CACHE_CONTROL 로 바꾼 새 응답. 그 밖에는 받은 응답 그대로. */
export function revalidateHtml(response: Response): Response {
  const type = response.headers.get("content-type") ?? "";
  const cacheControl = response.headers.get("cache-control") ?? "";
  // Next 는 미리 만든 화면에 s-maxage=1년을 붙인다. 중간 캐시가 그걸 잡으면 배포 뒤에도 옛 화면이 남는다.
  if (!type.toLowerCase().startsWith("text/html") || !S_MAXAGE.test(cacheControl)) return response;
  const headers = new Headers(response.headers);
  headers.set("cache-control", HTML_CACHE_CONTROL);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
