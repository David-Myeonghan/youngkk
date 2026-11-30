// Worker 진입점. OpenNext 가 만든 Next 서버를 감싸, 앞에서 깨진 주소를 거르고, DB 를 읽는 공개 응답을 데이터 센터 캐시에 두고,
// 뒤에서 HTML 캐시 머리말을 고치고, 설정 NOINDEX 가 "1" 이면(staging) 모든 응답에 noindex 를 단다(web/server/edge.ts 의 serveEdge).
// 정적 파일(.open-next/assets)은 이 코드를 거치지 않고 Cloudflare 가 바로 준다. 그쪽 머리말은 _headers 가 정한다.
import { default as handler } from "./.open-next/worker.js";
import { serveEdge } from "./server/edge";
import { defaultCache } from "./server/worker-cache";

export default {
  async fetch(request: Request, env: CloudflareEnv, ctx: ExecutionContext): Promise<Response> {
    return serveEdge(request, {
      next: (req) => handler.fetch(req, env, ctx),
      cache: defaultCache(),
      now: Date.now,
      noindex: env.NOINDEX,
      waitUntil: (promise) => ctx.waitUntil(promise),
    });
  },
};
