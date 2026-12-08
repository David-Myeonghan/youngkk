import { describe, expect, it } from "vitest";
import type { Word } from "../../../quiz-core/types";
import type { Progress } from "../../../quiz-state/progress";
import type { RoundState } from "./roundFlow";
import type { History } from "../history/history";
import { CONSENT_COPY, HOME_COPY, NOTICE, RECENT_COPY, RECENT_COUNT, RECORD_COPY, TODAY_WORD_COPY, homeModel, showConsentCard, todayWord } from "./homeModel";

const word = (i: number): Word => ({ id: `w${i}`, word: `단어${i}`, meaning: `뜻${i}`, examples: [], addedAt: "2026-01-01" });
const WORDS = Array.from({ length: 12 }, (_, i) => word(i));
const EMPTY: History = { rounds: 0, words: {} };
const TODAY = "2026-12-07";

const progress = (answered: number, total = 10): Progress => ({
  roundId: "r",
  wordIds: WORDS.slice(0, total).map((w) => w.id),
  answers: WORDS.slice(0, answered).map((w) => ({ wordId: w.id, choice: 0, correct: true })),
  startedAt: 0,
});

const at = 1;
const none: RoundState = { kind: "none" };
const resume = (p: Progress): RoundState => ({ kind: "resume", progress: p });

describe("homeModel", () => {
  it("웹과 같은 글을 쓴다", () => {
    expect(HOME_COPY).toEqual({ title: "뭔말이야", reply: "요즘 말, 얼마나 알아요?", start: "시작", restart: "새로 시작" });
    expect(NOTICE).toEqual({ wordsChanged: "단어가 바뀌어서 새로 시작해요.", expired: "시간이 지나서 새로 시작해요." });
  });

  it("풀던 판이 없으면 「시작」 하나", () => {
    const model = homeModel({ words: WORDS, round: none, history: EMPTY, notice: null, today: TODAY });
    expect(model.primary).toEqual({ kind: "start", label: "시작" });
    expect(model.restart).toBe(false);
  });

  it("풀던 판이 있으면 「이어 풀기 (n/N)」와 「새로 시작」", () => {
    const model = homeModel({ words: WORDS, round: resume(progress(1)), history: EMPTY, notice: null, today: TODAY });
    expect(model.primary).toEqual({ kind: "resume", label: "이어 풀기 (1/10)" });
    expect(model.restart).toBe(true);
  });

  it("아직 한 문제도 안 푼 판도 이어 풀기 (0/N)", () => {
    expect(homeModel({ words: WORDS, round: resume(progress(0)), history: EMPTY, notice: null, today: TODAY }).primary.label).toBe("이어 풀기 (0/10)");
  });

  it("다 풀고 결과를 안 본 판이면 「결과 보기」와 「새로 시작」", () => {
    const model = homeModel({ words: WORDS, round: { kind: "result", progress: progress(10) }, history: EMPTY, notice: null, today: TODAY });
    expect(model.primary).toEqual({ kind: "result", label: "결과 보기" });
    expect(model.restart).toBe(true);
  });

  it("판 크기를 그대로 보인다 (복습 판은 10보다 작을 수 있다)", () => {
    expect(homeModel({ words: WORDS, round: resume(progress(2, 4)), history: EMPTY, notice: null, today: TODAY }).primary.label).toBe("이어 풀기 (2/4)");
  });

  it("기록이 없으면 기록 카드가 없다", () => {
    expect(homeModel({ words: WORDS, round: none, history: EMPTY, notice: null, today: TODAY }).record).toBeNull();
  });

  it("기록 카드: 푼 판 · 아는 말 · 최고 점수 · 연속으로 푼 날, 칸마다 숫자와 이름을 한 덩어리로 읽는 글", () => {
    const history: History = {
      rounds: 3,
      words: {
        w0: { last: "correct", at, favorite: false },
        w1: { last: "wrong", at, favorite: false },
        w2: { last: "correct", at, favorite: true },
      },
      best: 7,
      days: ["2026-12-01", "2026-12-05", "2026-12-06"],
    };
    expect(homeModel({ words: WORDS, round: none, history, notice: null, today: TODAY }).record).toEqual({
      title: "내 기록",
      cells: [
        { key: "rounds", name: "푼 판", value: "3", label: "푼 판 3" },
        { key: "known", name: "아는 말", value: "2", label: "아는 말 2" },
        { key: "best", name: "최고 점수", value: "7 / 10", label: "최고 점수 10문제 중 7개" },
        { key: "streak", name: "연속으로 푼 날", value: "2일", label: "연속으로 푼 날 2일" },
      ],
    });
  });

  it("옛 기록(최고 점수 · 날짜 없음)은 0으로 보인다", () => {
    const history: History = { rounds: 2, words: { w0: { last: "correct", at, favorite: false } } };
    const cells = homeModel({ words: WORDS, round: none, history, notice: null, today: TODAY }).record?.cells;
    expect(cells?.map((c) => c.value)).toEqual(["2", "1", "0 / 10", "0일"]);
  });

  it("판을 끝내기 전이라도 푼 단어가 있으면 기록 카드를 보인다", () => {
    const history: History = { rounds: 0, words: { w0: { last: "wrong", at, favorite: false } } };
    expect(homeModel({ words: WORDS, round: none, history, notice: null, today: TODAY }).record?.cells.map((c) => c.label)).toEqual([
      "푼 판 0",
      "아는 말 0",
      "최고 점수 10문제 중 0개",
      "연속으로 푼 날 0일",
    ]);
  });

  it("카드 글", () => {
    expect(TODAY_WORD_COPY).toEqual({ title: "오늘의 단어", hint: "단어를 열어요" });
    expect(RECORD_COPY).toEqual({ title: "내 기록", rounds: "푼 판", known: "아는 말", best: "최고 점수", streak: "연속으로 푼 날" });
  });

  it("오늘의 단어 카드: 단어 · 뜻 · 첫 예문, 화면 읽기 글", () => {
    const words: Word[] = [{ id: "only", word: "킹받네", meaning: "열받네", examples: ["첫 예문", "둘째 예문"], addedAt: "2026-01-01" }];
    expect(homeModel({ words, round: none, history: EMPTY, notice: null, today: TODAY }).todayWord).toEqual({
      title: "오늘의 단어",
      wordId: "only",
      word: "킹받네",
      meaning: "열받네",
      example: "첫 예문",
      label: "오늘의 단어, 킹받네, 열받네",
      hint: "단어를 열어요",
    });
  });

  it("예문이 없으면 예문 자리가 null, 단어가 없으면 카드가 없다", () => {
    expect(homeModel({ words: WORDS, round: none, history: EMPTY, notice: null, today: TODAY }).todayWord?.example).toBeNull();
    expect(homeModel({ words: [], round: none, history: EMPTY, notice: null, today: TODAY }).todayWord).toBeNull();
  });

  it("틀린 단어 다시 풀기: 지금 목록에 있는 틀린 단어 수, 없으면 null", () => {
    const history: History = {
      rounds: 1,
      words: { w1: { last: "wrong", at, favorite: false }, w2: { last: "wrong", at, favorite: false }, gone: { last: "wrong", at, favorite: false } },
    };
    expect(homeModel({ words: WORDS, round: none, history, notice: null, today: TODAY }).review).toEqual({ wordIds: ["w1", "w2"], label: "틀린 단어 다시 풀기 (2)" });
    expect(homeModel({ words: WORDS, round: none, history: EMPTY, notice: null, today: TODAY }).review).toBeNull();
  });

  it("알림 한 줄은 받은 그대로", () => {
    expect(homeModel({ words: WORDS, round: none, history: EMPTY, notice: NOTICE.wordsChanged, today: TODAY }).notice).toBe(NOTICE.wordsChanged);
    expect(homeModel({ words: WORDS, round: none, history: EMPTY, notice: null, today: TODAY }).notice).toBeNull();
  });
});

describe("최근 푼 단어 카드", () => {
  const solved = (entries: [id: string, last: "correct" | "wrong", at: number][]): History => ({
    rounds: 1,
    words: Object.fromEntries(entries.map(([id, last, t]) => [id, { last, at: t, favorite: false }])),
  });
  const recentOf = (history: History, words = WORDS) => homeModel({ words, round: none, history, notice: null, today: TODAY }).recent;

  it("카드 글과 단어 수", () => {
    expect(RECENT_COPY).toEqual({ title: "최근 푼 단어" });
    expect(RECENT_COUNT).toBe(3);
  });

  it("푼 단어가 없으면 카드가 없다", () => {
    expect(recentOf(EMPTY)).toBeNull();
  });

  it("마지막으로 푼 때가 늦은 것부터 셋까지, 단어 · 뜻 · 맞힘 여부", () => {
    const history = solved([
      ["w1", "correct", 10],
      ["w2", "wrong", 40],
      ["w3", "correct", 30],
      ["w4", "wrong", 20],
    ]);
    expect(recentOf(history)).toEqual({
      title: "최근 푼 단어",
      words: [
        { wordId: "w2", word: "단어2", meaning: "뜻2", correct: false },
        { wordId: "w3", word: "단어3", meaning: "뜻3", correct: true },
        { wordId: "w4", word: "단어4", meaning: "뜻4", correct: false },
      ],
    });
  });

  it("셋보다 적게 풀었으면 푼 만큼만", () => {
    expect(recentOf(solved([["w5", "correct", 1]]))?.words.map((w) => w.wordId)).toEqual(["w5"]);
  });

  it("지금 목록에 없는 단어는 건너뛴다(내려간 단어). 남는 것이 없으면 카드가 없다", () => {
    const history = solved([
      ["gone", "correct", 50],
      ["w1", "wrong", 10],
    ]);
    expect(recentOf(history)?.words.map((w) => w.wordId)).toEqual(["w1"]);
    expect(recentOf(solved([["gone", "correct", 50]]))).toBeNull();
  });

  it("푼 때가 같으면 아이디 순(목록이 오는 순서와 상관없다)", () => {
    const history = solved([
      ["w3", "correct", 5],
      ["w1", "correct", 5],
    ]);
    expect(recentOf(history)?.words.map((w) => w.wordId)).toEqual(["w1", "w3"]);
    expect(recentOf(history, [...WORDS].reverse())?.words.map((w) => w.wordId)).toEqual(["w1", "w3"]);
  });
});

describe("사용 기록 동의 카드", () => {
  it("아직 답하지 않았고 추적 허용 창이 끝났을 때만 보인다", () => {
    expect(showConsentCard("unasked", true)).toBe(true);
    expect(showConsentCard("unasked", false)).toBe(false);
  });

  it.each(["granted", "denied"] as const)("%s 를 고른 뒤에는 다시 보이지 않는다", (consent) => {
    expect(showConsentCard(consent, true)).toBe(false);
    expect(showConsentCard(consent, false)).toBe(false);
  });

  it("카드 글. 두 버튼은 「보내기」 · 「안 보내기」이고 어디에도 「추적」이 없다", () => {
    expect(CONSENT_COPY).toEqual({
      question: "사용 기록을 보내서 문제를 고르는 데 써도 될까요?",
      detail: "어느 화면을 열었는지와 문제를 맞혔는지만 보내요. 이름 · 연락처 · 위치는 없어요.",
      yes: "보내기",
      no: "안 보내기",
    });
    expect(Object.values(CONSENT_COPY).join(" ")).not.toContain("추적");
  });
});

describe("todayWord — 오늘의 단어", () => {
  const many = Array.from({ length: 50 }, (_, i) => word(i));
  const day = (i: number) => new Date(Date.UTC(2026, 11, 1 + i)).toISOString().slice(0, 10);

  it("같은 날에는 늘 같은 단어, 목록 순서가 바뀌어도 같다", () => {
    const first = todayWord(many, TODAY);
    expect(first).not.toBeNull();
    expect(todayWord(many, TODAY)).toBe(first);
    expect(todayWord([...many].reverse(), TODAY)?.id).toBe(first?.id);
  });

  it("다른 날에는 대체로 다른 단어(30일 동안 단어 50개에서 15가지 넘게)", () => {
    const ids = new Set(Array.from({ length: 30 }, (_, i) => todayWord(many, day(i))?.id));
    expect(ids.size).toBeGreaterThan(15);
  });

  it("빈 목록이면 null", () => {
    expect(todayWord([], TODAY)).toBeNull();
  });

  it("목록이 바뀌어도 지금 목록 안의 단어를 고른다", () => {
    const fewer = many.slice(0, 7);
    for (let i = 0; i < 30; i++) expect(fewer).toContain(todayWord(fewer, day(i)));
  });
});
