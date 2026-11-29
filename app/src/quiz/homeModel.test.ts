import { describe, expect, it } from "vitest";
import type { Word } from "../../../quiz-core/types";
import type { Progress } from "../../../quiz-state/progress";
import type { RoundState } from "./roundFlow";
import type { History } from "../history/history";
import { CONSENT_COPY, HOME_COPY, NOTICE, homeModel, showConsentCard } from "./homeModel";

const word = (i: number): Word => ({ id: `w${i}`, word: `단어${i}`, meaning: `뜻${i}`, examples: [], addedAt: "2026-01-01" });
const WORDS = Array.from({ length: 12 }, (_, i) => word(i));
const EMPTY: History = { rounds: 0, words: {} };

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
    const model = homeModel({ words: WORDS, round: none, history: EMPTY, notice: null });
    expect(model.primary).toEqual({ kind: "start", label: "시작" });
    expect(model.restart).toBe(false);
  });

  it("풀던 판이 있으면 「이어 풀기 (n/N)」와 「새로 시작」", () => {
    const model = homeModel({ words: WORDS, round: resume(progress(1)), history: EMPTY, notice: null });
    expect(model.primary).toEqual({ kind: "resume", label: "이어 풀기 (1/10)" });
    expect(model.restart).toBe(true);
  });

  it("아직 한 문제도 안 푼 판도 이어 풀기 (0/N)", () => {
    expect(homeModel({ words: WORDS, round: resume(progress(0)), history: EMPTY, notice: null }).primary.label).toBe("이어 풀기 (0/10)");
  });

  it("다 풀고 결과를 안 본 판이면 「결과 보기」와 「새로 시작」", () => {
    const model = homeModel({ words: WORDS, round: { kind: "result", progress: progress(10) }, history: EMPTY, notice: null });
    expect(model.primary).toEqual({ kind: "result", label: "결과 보기" });
    expect(model.restart).toBe(true);
  });

  it("판 크기를 그대로 보인다 (복습 판은 10보다 작을 수 있다)", () => {
    expect(homeModel({ words: WORDS, round: resume(progress(2, 4)), history: EMPTY, notice: null }).primary.label).toBe("이어 풀기 (2/4)");
  });

  it("기록이 없으면 기록 줄이 없다", () => {
    expect(homeModel({ words: WORDS, round: none, history: EMPTY, notice: null }).record).toBeNull();
  });

  it("기록이 있으면 푼 판 수와 아는 말 수 한 줄", () => {
    const history: History = {
      rounds: 3,
      words: {
        w0: { last: "correct", at, favorite: false },
        w1: { last: "wrong", at, favorite: false },
        w2: { last: "correct", at, favorite: true },
      },
    };
    expect(homeModel({ words: WORDS, round: none, history, notice: null }).record).toBe("지금까지 3판 풀었고, 아는 말은 2개예요.");
  });

  it("판을 끝내기 전이라도 푼 단어가 있으면 기록 줄을 보인다", () => {
    const history: History = { rounds: 0, words: { w0: { last: "wrong", at, favorite: false } } };
    expect(homeModel({ words: WORDS, round: none, history, notice: null }).record).toBe("지금까지 0판 풀었고, 아는 말은 0개예요.");
  });

  it("틀린 단어 다시 풀기: 지금 목록에 있는 틀린 단어 수, 없으면 null", () => {
    const history: History = {
      rounds: 1,
      words: { w1: { last: "wrong", at, favorite: false }, w2: { last: "wrong", at, favorite: false }, gone: { last: "wrong", at, favorite: false } },
    };
    expect(homeModel({ words: WORDS, round: none, history, notice: null }).review).toEqual({ wordIds: ["w1", "w2"], label: "틀린 단어 다시 풀기 (2)" });
    expect(homeModel({ words: WORDS, round: none, history: EMPTY, notice: null }).review).toBeNull();
  });

  it("알림 한 줄은 받은 그대로", () => {
    expect(homeModel({ words: WORDS, round: none, history: EMPTY, notice: NOTICE.wordsChanged }).notice).toBe(NOTICE.wordsChanged);
    expect(homeModel({ words: WORDS, round: none, history: EMPTY, notice: null }).notice).toBeNull();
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
