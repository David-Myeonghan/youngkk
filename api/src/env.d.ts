declare namespace Cloudflare {
  interface GlobalProps {
    mainModule: typeof import("./index");
  }
  interface Env {
    DB: D1Database;
    ALLOWED_ORIGINS: string;
    STATS_TOKEN: string;
    ADMIN_TOKEN: string;
    /** 단어 페이지가 만드는 절대 주소(og:url · canonical)의 앞부분. 없으면 요청의 주소를 쓴다(next dev). 배포하는 두 환경은 web/wrangler.jsonc 에 적는다. */
    SITE_ORIGIN?: string;
    /** "1" 이면 Worker 가 내보내는 모든 응답에 X-Robots-Tag: noindex 를 단다(web/server/edge.ts). staging 에만 둔다. */
    NOINDEX?: string;
  }
}

type Env = Cloudflare.Env;
