import { getCloudflareContext } from "@opennextjs/cloudflare";

// Cloudflare 문맥은 이 파일에서만 꺼낸다. 화면 · 라우트는 getCloudflareContext 를 직접 부르지 않는다.
// 미리 만드는 라우트에서도 쓸 수 있는 것은 async 판뿐이라 늘 async 로 부른다.

/** Worker 바인딩(DB · ASSETS · 변수). */
export async function getEnv(): Promise<CloudflareEnv> {
  const { env } = await getCloudflareContext({ async: true });
  return env;
}

/** 지금 요청의 ExecutionContext. api/src 의 핸들러가 Worker 와 같은 모양으로 받는다. */
export async function getExecutionContext(): Promise<ExecutionContext> {
  const { ctx } = await getCloudflareContext({ async: true });
  return ctx;
}
