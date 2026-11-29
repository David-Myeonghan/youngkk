import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
import { createVanillaExtractPlugin } from "@vanilla-extract/next-plugin";
import type { NextConfig } from "next";

const withVanillaExtract = createVanillaExtractPlugin({ unstable_turbopack: { mode: "auto" } });

const nextConfig: NextConfig = {
  // /privacy/ 는 끝 슬래시가 붙은 주소로 공개돼 있다. Next 가 슬래시를 떼는 308 을 보내지 않게 한다.
  skipTrailingSlashRedirect: true,
  // 메타 태그를 흘려 보내지 않고(streaming metadata) 모든 User-Agent 에 봇과 같은 HTML 을 준다.
  // 가장자리 캐시(web/server/edge-cache.ts)는 User-Agent 를 가리지 않고 한 장을 모두에게 주므로, Next 가 브라우저와 봇에
  // 다른 HTML 을 그리면 처음 연 쪽의 것이 다른 쪽에 나간다. 메타가 늦게 풀려도 og 태그가 늘 <head> 에 있게 된다.
  htmlLimitedBots: /.*/,
  async rewrites() {
    // 배포에서는 정적 파일 처리가 /privacy/ 에 privacy/index.html 을 바로 준다. next dev 에서도 같은 파일을 주게 맞춘다.
    return { beforeFiles: [{ source: "/privacy/", destination: "/privacy/index.html" }], afterFiles: [], fallback: [] };
  },
};

export default withVanillaExtract(nextConfig);

// next dev 에서도 getCloudflareContext 가 wrangler.jsonc 의 바인딩(로컬 D1 등)을 받게 한다.
void initOpenNextCloudflareForDev();
