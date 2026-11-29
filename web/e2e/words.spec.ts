// /words.ko-KR.json 은 정적 파일이 아니라 DB 를 읽는 라우트다. 다른 시험처럼 가짜로 막지 않고 로컬 미리 보기의 진짜 응답을 본다.
// 관리 API 로 넣은 단어가 보이면, 같은 이름의 정적 파일에 가려지지도 빌드 때 굳지도 않은 것이다.
// 이 응답은 Worker 의 가장자리 캐시를 거쳐 60초(FRESH_MS) 동안 DB 를 다시 읽지 않는다. 그래서 게시 · 내림은 그 안에 보이기를 기다린다.
import { expect, test, type APIRequestContext } from "@playwright/test";
import { WEAK_ETAG } from "../../api/src/etag";
import { FRESH_MS } from "../server/edge-cache";
import { sampleWord } from "../../registry/testkit";
import { E2E_ADMIN_TOKEN } from "../playwright.config";

const auth = { Authorization: `Bearer ${E2E_ADMIN_TOKEN}` };

async function publicIds(request: APIRequestContext): Promise<string[]> {
  const res = await request.get("/words.ko-KR.json");
  expect(res.status()).toBe(200);
  const body = (await res.json()) as { locale: string; count: number; words: { id: string }[] };
  expect(body.locale).toBe("ko-KR");
  expect(body.count).toBe(body.words.length);
  return body.words.map((w) => w.id);
}

/** 캐시가 한 번 바뀔 만큼 기다린다. */
const REFRESH = { timeout: FRESH_MS + 15_000, intervals: [2_000] };

test("관리 API 로 게시한 단어가 캐시 기한 안에 /words.ko-KR.json 에 나오고, 초안은 나오지 않고 은퇴하면 사라진다", async ({ request }) => {
  test.setTimeout(3 * FRESH_MS + 30_000);
  // 로컬 D1 은 실행 사이에 남는다. 지우는 API 가 없어 실행마다 새 말을 쓰고 끝에 은퇴시킨다.
  const tag = Date.now().toString(36);
  const id = `e2e-${tag}`;
  const word = `시험말${tag}`;
  const put = await request.put("/api/admin/words", {
    headers: auth,
    data: { word: sampleWord({ id, word, meaning: "끝까지 도는지 보는 말", examples: [`${word} 하나`, `둘 ${word}`] }) },
  });
  expect(put.status()).toBe(201);
  expect(await publicIds(request)).not.toContain(id);

  const status = (to: string) => request.post("/api/admin/words/status", { headers: auth, data: { locale: "ko-KR", ids: [id], status: to } });
  expect((await status("active")).status()).toBe(200);
  await expect.poll(() => publicIds(request), REFRESH).toContain(id);

  const res = await request.get("/words.ko-KR.json");
  expect(res.headers()["cache-control"]).toBe("public, max-age=0, must-revalidate");
  const etag = res.headers()["etag"];
  expect(etag).toMatch(WEAK_ETAG);
  const again = await request.get("/words.ko-KR.json", { headers: { "If-None-Match": etag } });
  expect(again.status()).toBe(304);

  expect((await status("retired")).status()).toBe(200);
  await expect.poll(() => publicIds(request), REFRESH).not.toContain(id);
});

test("관리 API 는 토큰이 없으면 401", async ({ request }) => {
  const res = await request.get("/api/admin/words?locale=ko-KR&status=all");
  expect(res.status()).toBe(401);
  expect(await res.json()).toEqual({ code: "UNAUTHORIZED" });
});
