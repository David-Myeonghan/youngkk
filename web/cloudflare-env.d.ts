// Worker 의 바인딩 타입. `wrangler types` 가 만드는 650KB 파일 대신 쓰는 이름만 적는다.
// Workers 타입은 전역으로 깔지 않고 모듈에서 꺼내 온다. 전역으로 깔면 브라우저 코드의 Crypto · fetch 타입까지 섞인다.
import type {
  D1Database as WorkersD1Database,
  ExecutionContext as WorkersExecutionContext,
  Fetcher as WorkersFetcher,
} from "@cloudflare/workers-types";

declare global {
  type D1Database = WorkersD1Database;
  type Fetcher = WorkersFetcher;
  type ExecutionContext = WorkersExecutionContext;

  // ASSETS · WORKER_SELF_REFERENCE 는 @opennextjs/cloudflare 가 이미 선언한다. 여기에는 이 앱의 바인딩만 더한다.
  interface CloudflareEnv {
    DB: D1Database;
    ALLOWED_ORIGINS: string;
    STATS_TOKEN: string;
  }
}
