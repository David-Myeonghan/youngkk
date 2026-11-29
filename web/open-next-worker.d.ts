// .open-next/worker.js 는 opennextjs-cloudflare build 가 만든다. 빌드 전에도 worker.ts 의 타입 검사가 돌게 쓰는 모양만 적는다.
declare module "*/.open-next/worker.js" {
  const handler: {
    fetch(request: Request, env: CloudflareEnv, ctx: ExecutionContext): Promise<Response>;
  };
  export default handler;
}
