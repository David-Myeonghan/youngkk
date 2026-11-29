// Workers 의 기본 캐시(caches.default). 웹 타입(DOM)의 CacheStorage 에는 default 가 없어서,
// 전역 타입을 넓히지 않고(브라우저 코드까지 default 가 있는 것처럼 보이게 된다) 여기서 모양을 확인해 꺼낸다.
import type { EdgeCache } from "./edge-cache";

const isEdgeCache = (value: unknown): value is EdgeCache =>
  typeof value === "object" &&
  value !== null &&
  "match" in value && typeof value.match === "function" &&
  "put" in value && typeof value.put === "function" &&
  "delete" in value && typeof value.delete === "function";

/** 이 데이터 센터의 캐시. Workers 밖(브라우저 · node)에서 부르면 던진다. */
export function defaultCache(): EdgeCache {
  const storage: unknown = globalThis.caches;
  const cache = typeof storage === "object" && storage !== null && "default" in storage ? storage.default : undefined;
  if (!isEdgeCache(cache)) throw new Error("caches.default 가 없어요. Workers 런타임에서만 부를 수 있어요.");
  return cache;
}
