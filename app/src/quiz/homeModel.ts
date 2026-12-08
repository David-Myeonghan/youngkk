import { ROUND_SIZE } from "../../../quiz-core/round";
import { seededRng } from "../../../quiz-core/rng";
import type { Word } from "../../../quiz-core/types";
import { match } from "ts-pattern";
import type { UsageConsent } from "../consent/usage";
import { recordOf, streak, summary, type History } from "../history/history";
import { CARD_COPY } from "./questionModel";
import type { ResultRow } from "./resultModel";
import { reviewEntry, type ReviewEntry } from "./review";
import type { RoundState } from "./roundFlow";

// 웹 홈(web/src/activities/Home.tsx)과 같은 글.
export const HOME_COPY = { title: "뭔말이야", reply: "요즘 말, 얼마나 알아요?", start: "시작", restart: "새로 시작" } as const;

// 웹(web/src/app/screen.tsx)과 같은 글. 판을 버리고 홈으로 돌아온 이유를 한 줄로 알린다.
export const NOTICE = { wordsChanged: "단어가 바뀌어서 새로 시작해요.", expired: "시간이 지나서 새로 시작해요." } as const;

// 홈의 사용 기록 동의 카드. 「추적」이라는 말은 쓰지 않는다(광고의 추적 허용 창과 다른 일이다).
export const CONSENT_COPY = {
  question: "사용 기록을 보내서 문제를 고르는 데 써도 될까요?",
  detail: "어느 화면을 열었는지와 문제를 맞혔는지만 보내요. 이름 · 연락처 · 위치는 없어요.",
  yes: "보내기",
  no: "안 보내기",
} as const;

/**
 * 동의 카드를 보일지. 한 번 고르면(granted · denied) 다시 묻지 않는다.
 * 광고의 추적 허용 창과 한꺼번에 묻지 않으려고, 그 창이 끝난 뒤(답했거나 물을 수 없을 때)에만 보인다.
 */
export const showConsentCard = (consent: UsageConsent, trackingPromptSettled: boolean): boolean => consent === "unasked" && trackingPromptSettled;

/** 홈의 「오늘의 단어」 카드. 카드 전체가 단어 상세를 여는 버튼이다. */
export const TODAY_WORD_COPY = { title: "오늘의 단어", hint: "단어를 열어요" } as const;

/** 홈의 「내 기록」 카드의 제목과 칸 이름. */
export const RECORD_COPY = { title: "내 기록", rounds: "푼 판", known: "아는 말", best: "최고 점수", streak: "연속으로 푼 날" } as const;

/**
 * 오늘의 단어. 같은 날(today, 기기 현지 날짜 YYYY-MM-DD)에는 늘 같은 단어다.
 * 날짜를 씨앗으로 아이디 순으로 늘어놓은 목록에서 하나를 고른다(목록이 오는 순서와 상관없게).
 * 목록이 바뀌면 같은 날이라도 다른 단어가 될 수 있다. 빈 목록이면 null.
 */
/** 아이디 순(오름차순) 비교. 목록이 오는 순서와 상관없이 늘 같은 순서를 만든다. */
const byId = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

export function todayWord(words: readonly Word[], today: string): Word | null {
  if (words.length === 0) return null;
  const sorted = [...words].sort((a, b) => byId(a.id, b.id));
  return sorted[Math.floor(seededRng(today)() * sorted.length)] ?? null;
}

/** 홈의 「최근 푼 단어」 카드. 마지막으로 푼 때가 늦은 단어부터 RECENT_COUNT 개. 줄은 결과의 줄과 같은 모양(ResultRow)이다. */
export const RECENT_COPY = { title: "최근 푼 단어" } as const;
export const RECENT_COUNT = 3;

export interface HomeInput {
  words: Word[];
  round: RoundState;
  history: History;
  notice: string | null;
  /** 기기 현지 날짜(YYYY-MM-DD). 오늘의 단어와 연속으로 푼 날을 정한다. */
  today: string;
}

export interface TodayWordCard {
  title: string;
  wordId: string;
  word: string;
  meaning: string;
  /** 첫 예문. 예문이 없는 단어면 null. */
  example: string | null;
  /** 화면 읽기 글(「오늘의 단어, 단어, 뜻」). */
  label: string;
  hint: string;
}

export interface RecordCell {
  key: "rounds" | "known" | "best" | "streak";
  name: string;
  value: string;
  /** 화면 읽기 글. 숫자와 이름을 한 덩어리로(「푼 판 3」). */
  label: string;
}

export interface HomeModel {
  primary: { kind: "start"; label: string } | { kind: "resume"; label: string } | { kind: "result"; label: string };
  /** 이어 풀 판 · 결과를 못 본 판이 있을 때만 「새로 시작」을 같이 보인다. */
  restart: boolean;
  /** 오늘의 단어 카드. 단어 목록이 비었으면 null. */
  todayWord: TodayWordCard | null;
  /** 내 기록 카드(푼 판 · 아는 말 · 최고 점수 · 연속으로 푼 날). 아무것도 풀지 않았으면 null. */
  record: { title: string; cells: RecordCell[] } | null;
  /** 최근 푼 단어 카드. 지금 목록에 있는 단어를 하나도 안 풀었으면 null. */
  recent: { title: string; words: ResultRow[] } | null;
  /** 「틀린 단어 다시 풀기 (n)」과 그 단어들. 틀린 단어가 없으면 null. */
  review: ReviewEntry | null;
  notice: string | null;
}

function todayWordCard(words: Word[], today: string): TodayWordCard | null {
  const word = todayWord(words, today);
  if (word === null) return null;
  return {
    title: TODAY_WORD_COPY.title,
    wordId: word.id,
    word: word.word,
    meaning: word.meaning,
    example: word.examples[0] ?? null,
    label: `${TODAY_WORD_COPY.title}, ${word.word}, ${word.meaning}`,
    hint: TODAY_WORD_COPY.hint,
  };
}

function recordCells(history: History, today: string): RecordCell[] {
  const { rounds, known } = summary(history);
  const best = history.best ?? 0;
  const days = streak(history.days ?? [], today);
  return [
    { key: "rounds", name: RECORD_COPY.rounds, value: `${rounds}`, label: `${RECORD_COPY.rounds} ${rounds}` },
    { key: "known", name: RECORD_COPY.known, value: `${known}`, label: `${RECORD_COPY.known} ${known}` },
    { key: "best", name: RECORD_COPY.best, value: `${best} / ${ROUND_SIZE}`, label: `${RECORD_COPY.best} ${ROUND_SIZE}문제 중 ${best}개` },
    { key: "streak", name: RECORD_COPY.streak, value: `${days}일`, label: `${RECORD_COPY.streak} ${days}일` },
  ];
}

/** 지금 목록에 있는 단어만, 마지막으로 푼 때(at)가 늦은 것부터. 같은 때면 아이디 순이다. */
function recentWords(history: History, words: Word[]): { title: string; words: ResultRow[] } | null {
  const solved = words
    .flatMap((w) => {
      const record = recordOf(history, w.id);
      return record === undefined ? [] : [{ w, record }];
    })
    .sort((a, b) => b.record.at - a.record.at || byId(a.w.id, b.w.id))
    .slice(0, RECENT_COUNT)
    .map(({ w, record }) => ({ wordId: w.id, word: w.word, meaning: w.meaning, correct: record.last === "correct" }));
  return solved.length === 0 ? null : { title: RECENT_COPY.title, words: solved };
}

export function homeModel({ words, round, history, notice, today }: HomeInput): HomeModel {
  const { rounds, seen } = summary(history);
  return {
    primary: match(round)
      .with({ kind: "none" }, () => ({ kind: "start" as const, label: HOME_COPY.start }))
      .with({ kind: "resume" }, ({ progress }) => ({
        kind: "resume" as const,
        label: `이어 풀기 (${progress.answers.length}/${progress.wordIds.length})`,
      }))
      // 단어 카드의 마지막 버튼과 같은 글이다
      .with({ kind: "result" }, () => ({ kind: "result" as const, label: CARD_COPY.result }))
      .exhaustive(),
    restart: round.kind !== "none",
    todayWord: todayWordCard(words, today),
    record: rounds > 0 || seen > 0 ? { title: RECORD_COPY.title, cells: recordCells(history, today) } : null,
    recent: recentWords(history, words),
    review: reviewEntry(history, words),
    notice,
  };
}
