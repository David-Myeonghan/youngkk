declare namespace Cloudflare {
  interface GlobalProps {
    mainModule: typeof import("./index");
  }
  interface Env {
    DB: D1Database;
    ALLOWED_ORIGINS: string;
    STATS_TOKEN: string;
    ADMIN_TOKEN: string;
  }
}

type Env = Cloudflare.Env;
