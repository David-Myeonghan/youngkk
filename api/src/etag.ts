// 단어 응답의 ETag. 서버(words.ts)가 만들고, 배포 확인 목록(web/smoke)이 같은 모양인지 보고, 가장자리 캐시(web/server/edge-cache.ts)가 304 를 판정한다.
// 같은 경로의 정적 파일이 라우트를 가리면 Cloudflare 가 강한 ETag 를 달아 보내므로 이 모양으로 둘을 가린다.

/** 본문 SHA-256 앞 16자리의 약한 ETag. JSON 을 바이트 단위로 같게 만든다는 약속은 하지 않아 약한 쪽이다. */
export const WEAK_ETAG = /^W\/"[0-9a-f]{16}"$/;

const hex = (bytes: ArrayBuffer) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");

/** 같은 본문이면 같은 값이다. 모양은 WEAK_ETAG. */
export const weakEtagOf = async (body: string): Promise<string> =>
  `W/"${hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(body))).slice(0, 16)}"`;

/** If-None-Match 가 이 ETag 와 맞는지. 쉼표로 여럿을 줄 수 있고, 약한 비교라 W/ 를 떼고 본다. 단어 응답과 가장자리 캐시가 같이 쓴다. */
export const matchesEtag = (header: string | null, etag: string): boolean => {
  if (header === null) return false;
  const bare = (tag: string) => tag.trim().replace(/^W\//, "");
  return header.split(",").some((tag) => bare(tag) === bare(etag));
};
