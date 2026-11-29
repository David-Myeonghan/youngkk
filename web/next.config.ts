import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
import { createVanillaExtractPlugin } from "@vanilla-extract/next-plugin";
import type { NextConfig } from "next";

const withVanillaExtract = createVanillaExtractPlugin({ unstable_turbopack: { mode: "auto" } });

const nextConfig: NextConfig = {
  // /privacy/ 는 끝 슬래시가 붙은 주소로 공개돼 있다. Next 가 슬래시를 떼는 308 을 보내지 않게 한다.
  skipTrailingSlashRedirect: true,
  async rewrites() {
    // 배포에서는 정적 파일 처리가 /privacy/ 에 privacy/index.html 을 바로 준다. next dev 에서도 같은 파일을 주게 맞춘다.
    return { beforeFiles: [{ source: "/privacy/", destination: "/privacy/index.html" }], afterFiles: [], fallback: [] };
  },
};

export default withVanillaExtract(nextConfig);

// next dev 에서도 getCloudflareContext 가 wrangler.jsonc 의 바인딩(로컬 D1 등)을 받게 한다.
void initOpenNextCloudflareForDev();
