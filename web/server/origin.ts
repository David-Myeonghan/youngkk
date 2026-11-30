// 서버에서 그리는 페이지가 절대 주소(og:url · canonical · 공유 주소)를 만들 때 쓰는 앞부분.
// 설정 SITE_ORIGIN 이 있으면 그것으로 정한다. 지금은 두 환경(web/wrangler.jsonc)과 로컬 미리 보기 모두 적고, next dev 도
// initOpenNextCloudflareForDev 로 맨 위 vars 를 받아 실서버 주소를 쓴다. 요청이 온 주소는 SITE_ORIGIN 이 없는 설정에서만 쓴다.

/** `get` 만 쓰는 머리말. Next 의 headers() 와 Request.headers 가 이 모양이다. */
type HeaderReader = { get(name: string): string | null };

const PROTOCOLS = new Set(["http", "https"]);

/** SITE_ORIGIN 이 있으면 그 origin, 없으면 `<x-forwarded-proto>://<host>`. proto 는 Worker(web/server/edge.ts)가 실제 주소에서 적는다. */
export function siteOrigin(configured: string | undefined, headers: HeaderReader): string {
  if (configured !== undefined) return new URL(configured).origin;
  const proto = headers.get("x-forwarded-proto");
  if (proto === null || !PROTOCOLS.has(proto)) throw new Error(`x-forwarded-proto 가 http · https 가 아니에요: ${String(proto)}`);
  const host = headers.get("host");
  if (host === null) throw new Error("host 머리말이 없어요");
  const origin = new URL(`${proto}://${host}`);
  if (origin.host !== host.toLowerCase()) throw new Error(`host 가 주소의 호스트 모양이 아니에요: ${host}`);
  return origin.origin;
}
