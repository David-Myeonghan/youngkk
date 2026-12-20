export type Now = () => number;
export type Handler = (request: Request, env: Env, now: Now) => Response | Promise<Response>;

export const json = (code: string, status: number) => Response.json({ code }, { status });

/** 토큰이 없거나 틀린 관리 · 통계 API 의 답. */
export const unauthorized = () => json("UNAUTHORIZED", 401);

export const noContent = () => new Response(null, { status: 204 });
