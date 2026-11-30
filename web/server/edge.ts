// Worker 가 Next 앞뒤에서 하는 일: 깨진 주소 거르기, DB 를 읽는 공개 응답의 가장자리 캐시, 미리 만든 HTML 의 캐시 머리말 고치기,
// 검색에 잡히면 안 되는 환경(staging)에서 모든 응답에 noindex 달기.
import { json } from "../../api/src/http";
import { isCacheable, loadRequestFor, withEdgeCache, type EdgeCache } from "./edge-cache";
import { NOINDEX_ROBOTS_TAG } from "./noindex";

/** 배포 뒤 바로 새 화면을 받게, 브라우저 · 중간 캐시 모두 매번 다시 묻게 한다. 정적 파일의 기본값과 같다. */
export const HTML_CACHE_CONTROL = "public, max-age=0, must-revalidate";

const S_MAXAGE = /(^|[\s,])s-maxage\s*=/i;

/** 설정 NOINDEX 가 "1" 이면 X-Robots-Tag 를 단 새 응답(정적 파일에는 배포 때 같은 값을 _headers 로 단다), 아니면 받은 응답 그대로. fetch · 캐시가 준 응답은 머리말을 못 바꿔 새로 만든다. */
export function withNoindex(response: Response, noindex: string | undefined): Response {
  if (noindex !== "1") return response;
  const headers = new Headers(response.headers);
  headers.set("x-robots-tag", NOINDEX_ROBOTS_TAG);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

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

/**
 * Next 에 넘기는 요청. x-forwarded-proto 는 Worker 가 받은 실제 주소의 것으로 적고, 밖에서 단 x-forwarded-host 는 지운다.
 * OpenNext 는 x-forwarded-host 가 있으면 그것을 host 로 바꾸고, 단어 페이지는 host 로 절대 주소(og:url · canonical)를 만든다.
 * 그대로 두면 누군가 단 값이 캐시에 담겨 모두에게 나간다.
 */
function forNext(request: Request): Request {
  const headers = new Headers(request.headers);
  headers.delete("x-forwarded-host");
  headers.set("x-forwarded-proto", new URL(request.url).protocol.replace(/:$/, ""));
  return new Request(request, { headers });
}

export interface EdgeDeps {
  /** OpenNext 가 만든 Next 서버. */
  next: (request: Request) => Promise<Response>;
  cache: EdgeCache;
  now: () => number;
  /** 설정 NOINDEX(staging 만 "1"). 캐시에서 꺼낸 응답 · 400 까지 Worker 가 내보내는 모든 응답에 noindex 를 단다. */
  noindex: string | undefined;
  waitUntil(promise: Promise<unknown>): void;
}

/** Worker 의 fetch 한 번: 깨진 주소 거르기 → (캐시할 주소면) 가장자리 캐시 → Next → HTML 캐시 머리말 고치기 → (NOINDEX 면) noindex 달기. */
export async function serveEdge(request: Request, deps: EdgeDeps): Promise<Response> {
  return withNoindex(await serve(request, deps), deps.noindex);
}

async function serve(request: Request, deps: EdgeDeps): Promise<Response> {
  const rejected = rejectMalformedUrl(request);
  if (rejected !== null) return rejected;
  if (!isCacheable(request)) return revalidateHtml(await deps.next(forNext(request)));
  const response = await withEdgeCache(request, {
    cache: deps.cache,
    now: deps.now,
    waitUntil: (promise) => deps.waitUntil(promise),
    load: () => deps.next(forNext(loadRequestFor(request))),
  });
  return revalidateHtml(response);
}
