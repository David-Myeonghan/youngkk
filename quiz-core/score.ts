export function score(answers: { correct: boolean }[]): { correct: number; total: number } {
  return { correct: answers.filter((a) => a.correct).length, total: answers.length };
}

// 10문제 기준 경계: 0~2, 3~4, 5~6, 7~9, 10
const TIER_FLOORS = [0.3, 0.5, 0.7, 1] as const;

export function resultTier(correct: number, total: number): 0 | 1 | 2 | 3 | 4 {
  if (total <= 0) return 0;
  const ratio = correct / total;
  if (ratio >= TIER_FLOORS[3]) return 4;
  if (ratio >= TIER_FLOORS[2]) return 3;
  if (ratio >= TIER_FLOORS[1]) return 2;
  if (ratio >= TIER_FLOORS[0]) return 1;
  return 0;
}

export const RESULT_COPY: Record<"ko-KR", [string, string, string, string, string]> = {
  // 맞힌 비율 30% 미만 · 50% 미만 · 70% 미만 · 100% 미만 · 다 맞힘 (2026-12-07 David 확정)
  "ko-KR": ["단톡방에서 읽씹당하는 중", "눈치로 버티는 중", "절반은 MZ", "요즘 말 중급자", "너 젠지?"],
};

/** result-copy 실험의 B(새 문구). 단계는 RESULT_COPY 와 같다(2026-12-24, AI가 고름 — David가 바꿀 수 있음). */
export const RESULT_COPY_NEW: Record<"ko-KR", [string, string, string, string, string]> = {
  "ko-KR": ["젠지 말 통역사 필요함", "아는 척하다 들킬 각", "반은 알아듣는 중", "젠지랑 대화 가능", "젠지 인증 완료"],
};
