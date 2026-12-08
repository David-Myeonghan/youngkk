import { shuffled, type Rng } from "./rng";
import type { Word } from "./types";

export interface RoundOptions {
  today: string;
  rng: Rng;
  size?: number;
  newCount?: number;
  newWithinDays?: number;
  /**
   * 마지막에 맞힌 단어의 아이디 → 맞힌 때(ms). 여기 있는 단어는 판에 넣지 않고, 나머지 단어로 판을 못 채울 때만
   * 오래전에 맞힌 것부터 채운다. 틀린 단어와 안 푼 단어는 늘 고를 수 있다.
   */
  solvedAt?: ReadonlyMap<string, number>;
}

const DAY_MS = 86_400_000;
const NEW_WITHIN_DAYS = 7;
/** 한 판의 문제 수. 판을 만드는 곳은 모두 이 값을 쓴다. */
export const ROUND_SIZE = 10;

/** 아이디 순(오름차순) 비교. 목록이 오는 순서와 상관없이 늘 같은 순서를 만든다. */
export const byId = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** YYYY-MM-DD 이고 달력에 있는 날이면 그 날의 UTC 0시를 일 단위로(하루 차이가 1), 아니면 null. */
export function utcDay(date: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const ms = Date.UTC(year, month - 1, day);
  const parsed = new Date(ms);
  if (parsed.getUTCFullYear() !== year || parsed.getUTCMonth() !== month - 1 || parsed.getUTCDate() !== day) {
    return null;
  }
  return ms / DAY_MS;
}

function isNewOn(word: Word, today: number, withinDays: number): boolean {
  const added = utcDay(word.addedAt);
  if (added === null) return false;
  const age = today - added;
  return age >= 0 && age <= withinDays;
}

export function isNew(word: Word, today: string, withinDays = NEW_WITHIN_DAYS): boolean {
  const now = utcDay(today);
  return now !== null && isNewOn(word, now, withinDays);
}

export function pickRound(words: Word[], opts: RoundOptions): Word[] {
  const { rng } = opts;
  const size = Math.max(0, Math.floor(opts.size ?? ROUND_SIZE));
  const newCount = Math.max(0, Math.floor(opts.newCount ?? 3));
  const withinDays = opts.newWithinDays ?? NEW_WITHIN_DAYS;
  const today = utcDay(opts.today);
  if (today === null) throw new Error(`pickRound: today must be YYYY-MM-DD, got ${JSON.stringify(opts.today)}`);

  const seen = new Set<string>();
  const active = words.filter((w) => {
    if ((w.status ?? "active") !== "active" || seen.has(w.id)) return false;
    seen.add(w.id);
    return true;
  });
  const solvedAt = opts.solvedAt ?? new Map<string, number>();
  const open = active.filter((w) => !solvedAt.has(w.id));
  const fresh = shuffled(
    open.filter((w) => isNewOn(w, today, withinDays)),
    rng,
  );
  const old = shuffled(
    open.filter((w) => !isNewOn(w, today, withinDays)),
    rng,
  );

  const chosenNew = fresh.slice(0, Math.min(newCount, size));
  const rest = [...old, ...fresh.slice(chosenNew.length)];
  const chosen = [...chosenNew, ...rest.slice(0, size - chosenNew.length)];
  if (chosen.length < size) {
    const solved = active
      .flatMap((w) => {
        const at = solvedAt.get(w.id);
        return at === undefined ? [] : [{ w, at }];
      })
      .sort((a, b) => a.at - b.at || byId(a.w.id, b.w.id))
      .map(({ w }) => w);
    chosen.push(...solved.slice(0, size - chosen.length));
  }
  return shuffled(chosen, rng);
}
