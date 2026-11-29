// DB 를 읽는 두 공개 응답(/words.ko-KR.json, /w/<id>)을 데이터 센터의 캐시(Cache API)에 잠시 둔다.
// 같은 주소를 1분 안에 다시 받으면 DB 와 Next 를 부르지 않아 CPU 와 지연이 줄고, DB 가 죽으면 하루까지 묵은 것을 준다.
// Cache API 는 stale-while-revalidate 를 모르고 만료된 것은 match 가 돌려주지 않는다. 그래서 하루짜리로 담고
// 신선한지는 담은 시각(x-yk-stored-at)으로 여기서 가린다. 캐시 · 시계 · 미룬 일 · Next 부르기는 밖에서 받는다(시험에서 가짜로 바꾼다).
import { match, P } from "ts-pattern";
import { matchesEtag } from "../../api/src/etag";
import { LOCALE } from "../../quiz-state/locale";
import { isWordId } from "../../registry/word-rules";

/** 이 안에는 DB 를 다시 읽지 않는다. 게시 · 내림이 공개 응답에 보이기까지 이만큼 걸릴 수 있다. */
export const FRESH_MS = 60_000;
/** DB 가 죽었을 때 이만큼 묵은 것까지 준다. 캐시에 담는 기한도 이것이다. */
export const STALE_MS = 86_400_000;

/** 응답이 어디서 왔는지 밖에 알리는 머리말. 배포 확인 목록이 이 값을 적는다. */
export const CACHE_STATE_HEADER = "x-yk-cache";
export type CacheState = "HIT" | "MISS" | "STALE";

// 담을 때만 붙이고 돌려줄 때 떼는 머리말. Worker 밖으로 나가지 않는다.
const STORED_AT = "x-yk-stored-at";
const ORIGINAL_CACHE_CONTROL = "x-yk-cache-control";
const STORE_CACHE_CONTROL = `s-maxage=${STALE_MS / 1000}`;

const WORDS_PATH = `/words.${LOCALE}.json`;
const WORD_PAGE_PREFIX = "/w/";

/** 이 모듈이 쓰는 Cache 의 부분. Workers 의 caches.default 가 이 모양이다. */
export type EdgeCache = Pick<Cache, "match" | "put" | "delete">;

export interface EdgeCacheDeps {
  cache: EdgeCache;
  now: () => number;
  waitUntil(promise: Promise<unknown>): void;
  load: () => Promise<Response>;
}

/** 끝 슬래시 하나를 뗀 경로. Next 는 /w/<id>/ 와 /words.ko-KR.json/ 에도 같은 응답을 그리므로 한 열쇠로 묶는다. */
const pathOf = (url: URL): string => (url.pathname.endsWith("/") ? url.pathname.slice(0, -1) : url.pathname);

/** GET 이고 경로가 /words.ko-KR.json 또는 /w/<아이디 모양>(끝 슬래시 하나는 허용). Next 의 화면 조각(RSC) 요청은 같은 주소라도 HTML 이 아니라 뺀다. */
export function isCacheable(request: Request): boolean {
  if (request.method !== "GET" || request.headers.has("rsc")) return false;
  const path = pathOf(new URL(request.url));
  if (path === WORDS_PATH) return true;
  return path.startsWith(WORD_PAGE_PREFIX) && isWordId(path.slice(WORD_PAGE_PREFIX.length));
}

/** 캐시 열쇠와 load 가 받는 주소. 쿼리와 끝 슬래시를 떼어 ?r= 같은 값이나 / 로 캐시를 비켜 가거나 불리지 못하게 한다. */
const keyUrl = (request: Request): string => {
  const url = new URL(request.url);
  url.pathname = pathOf(url);
  url.search = "";
  url.hash = "";
  return url.href;
};

/**
 * load 에 넘길 요청: 열쇠와 같은 주소에 조건부 머리말(If-None-Match · If-Modified-Since)을 뗀 GET.
 * 조건이 붙으면 Next 가 본문 없는 304 를 줘 담을 것이 없다. 304 판정은 여기서 담은 ETag 로 한다.
 */
export function loadRequestFor(request: Request): Request {
  const headers = new Headers(request.headers);
  headers.delete("if-none-match");
  headers.delete("if-modified-since");
  return new Request(keyUrl(request), { method: "GET", headers });
}

/** 담아 둔 지 몇 ms 인지. 담은 시각이 없거나 읽을 수 없으면(이 모듈이 담은 것이 아니면) null. */
function ageOf(cached: Response, now: number): number | null {
  const storedAt = Number(cached.headers.get(STORED_AT));
  return cached.headers.has(STORED_AT) && Number.isFinite(storedAt) ? now - storedAt : null;
}

/** 200 이고 Set-Cookie 가 없는(Cloudflare 가 담지 않는다) 응답만 담는다. 그 밖에 put 이 거절하는 것(Vary: * 등)은 던지고, later 가 삼킨다. */
const isStorable = (response: Response): boolean => response.status === 200 && !response.headers.has("set-cookie");

function storedCopy(body: ArrayBuffer, response: Response, now: number): Response {
  const headers = new Headers(response.headers);
  const original = response.headers.get("cache-control");
  if (original !== null) headers.set(ORIGINAL_CACHE_CONTROL, original);
  headers.set("cache-control", STORE_CACHE_CONTROL);
  headers.set(STORED_AT, String(now));
  return new Response(body, { status: response.status, headers });
}

/** 담아 둔 응답의 머리말을 load 가 준 그대로 되돌린다. */
function restoredHeaders(cached: Response): Headers {
  const headers = new Headers(cached.headers);
  const original = headers.get(ORIGINAL_CACHE_CONTROL);
  if (original === null) headers.delete("cache-control");
  else headers.set("cache-control", original);
  headers.delete(ORIGINAL_CACHE_CONTROL);
  headers.delete(STORED_AT);
  return headers;
}

/** 내보내는 응답. If-None-Match 가 200 응답의 ETag 와 맞으면 본문 없는 304 로 바꾼다. */
function answer(request: Request, body: BodyInit | null, status: number, headers: Headers, state: CacheState): Response {
  headers.set(CACHE_STATE_HEADER, state);
  const etag = headers.get("etag");
  if (status === 200 && etag !== null && matchesEtag(request.headers.get("if-none-match"), etag)) {
    headers.delete("content-type");
    headers.delete("content-length");
    return new Response(null, { status: 304, headers });
  }
  return new Response(body, { status, headers });
}

const fromCache = (request: Request, cached: Response, state: CacheState) =>
  answer(request, cached.body, cached.status, restoredHeaders(cached), state);

/** 캐시가 실패해도 응답은 나가야 한다. 던지는 것(바로 · 나중에)을 모두 삼키고 미룬 일로 넘긴다. */
function later(deps: EdgeCacheDeps, run: () => Promise<unknown>): void {
  try {
    deps.waitUntil(run().catch((error: unknown) => console.error("edge cache write failed", error)));
  } catch (error) {
    console.error("edge cache write failed", error);
  }
}

async function cachedFor(deps: EdgeCacheDeps, key: string): Promise<Response | undefined> {
  try {
    return await deps.cache.match(key);
  } catch (error) {
    console.error("edge cache read failed", error);
    return undefined;
  }
}

type Loaded = { kind: "response"; response: Response } | { kind: "threw"; error: unknown };

/**
 * 신선한 캐시가 있으면 그것(x-yk-cache: HIT). 없으면 load() 를 부르고 200 이면 저장(MISS).
 * load 가 5xx 이거나 던지고 하루 안에 담은 것이 있으면 그것(STALE). 404 는 담지 않고 있던 것을 지운다.
 */
export async function withEdgeCache(request: Request, deps: EdgeCacheDeps): Promise<Response> {
  const key = keyUrl(request);
  const now = deps.now();
  const cached = await cachedFor(deps, key);
  const age = cached === undefined ? null : ageOf(cached, now);
  if (cached !== undefined && age !== null && age < FRESH_MS) return fromCache(request, cached, "HIT");

  const loaded: Loaded = await deps.load().then(
    (response) => ({ kind: "response", response }) as const,
    (error: unknown) => ({ kind: "threw", error }) as const,
  );
  const stale = cached !== undefined && age !== null && age < STALE_MS ? cached : undefined;

  return match(loaded)
    .with({ kind: "threw" }, ({ error }) => {
      if (stale === undefined) throw error;
      console.error("edge cache: load threw, serving stale", error);
      return fromCache(request, stale, "STALE");
    })
    .with({ kind: "response", response: P.when((r) => r.status >= 500) }, ({ response }) =>
      stale === undefined ? answer(request, response.body, response.status, new Headers(response.headers), "MISS") : fromCache(request, stale, "STALE"),
    )
    .with({ kind: "response", response: P.when(isStorable) }, async ({ response }) => {
      const body = await response.arrayBuffer();
      later(deps, () => deps.cache.put(key, storedCopy(body, response, now)));
      return answer(request, body, response.status, new Headers(response.headers), "MISS");
    })
    .with({ kind: "response" }, ({ response }) => {
      // 내린 단어의 옛 페이지가 DB 가 죽었을 때 STALE 로 되살아나지 않게 지운다.
      if (response.status === 404 && cached !== undefined) later(deps, () => deps.cache.delete(key));
      return answer(request, response.body, response.status, new Headers(response.headers), "MISS");
    })
    .exhaustive();
}
