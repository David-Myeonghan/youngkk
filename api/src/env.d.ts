declare namespace Cloudflare {
  interface GlobalProps {
    mainModule: typeof import("./index");
  }
  interface Env {
    DB: D1Database;
    ALLOWED_ORIGINS: string;
    STATS_TOKEN: string;
    ADMIN_TOKEN: string;
    /** 단어 페이지가 만드는 절대 주소(og:url · canonical)의 앞부분. 없으면 요청의 주소를 쓴다(staging · 로컬). */
    SITE_ORIGIN?: string;
  }
}

type Env = Cloudflare.Env;
