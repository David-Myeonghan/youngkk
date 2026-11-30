// 검색 막기 머리말 값. Worker(web/server/edge.ts)와 정적 파일 규칙을 만드는 배포 스크립트(web/smoke/noindex-assets.ts)가 같이 쓴다.
// 배포 스크립트는 Worker 타입 없이 Node 로 돌아서, 아무것도 가져오지 않는 이 파일에 둔다.

/** 검색 엔진이 담지도 따라가지도 말라는 X-Robots-Tag 값. */
export const NOINDEX_ROBOTS_TAG = "noindex, nofollow";
