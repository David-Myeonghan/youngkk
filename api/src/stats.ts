import { isAuthorized } from "./auth";
import { readStats } from "./db";
import { json, type Handler } from "./http";
import { badRequest } from "./validate";

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;
const MAX_RANGE_DAYS = 92;

const parseDay = (value: string | null): number | null => {
  if (value === null || !DAY.test(value)) return null;
  const ms = Date.parse(`${value}T00:00:00Z`);
  return Number.isNaN(ms) || new Date(ms).toISOString().slice(0, 10) !== value ? null : ms;
};

export const getStats: Handler = async (request, env) => {
  if (!(await isAuthorized(request, env.STATS_TOKEN))) return json("UNAUTHORIZED", 401);
  const params = new URL(request.url).searchParams;
  const from = params.get("from");
  const to = params.get("to");
  const fromMs = parseDay(from);
  const toMs = parseDay(to);
  if (from === null || to === null || fromMs === null || toMs === null) return badRequest();
  if (fromMs > toMs || (toMs - fromMs) / DAY_MS + 1 > MAX_RANGE_DAYS) return badRequest();
  const stats = await readStats(env, from, to);
  return Response.json(stats, { headers: { "Cache-Control": "no-store" } });
};
