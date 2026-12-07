export interface Word {
  id: string;
  word: string;
  meaning: string;
  examples: string[];
  origin?: string;
  funnyWrong?: string[];
  /** 뜻의 출처(https 주소). 옛 꾸러미 · 옛 저장 단어에는 없다. 모양은 quiz-state 의 parseWords 가 본다. */
  sources?: string[];
  addedAt: string;
  locale?: string;
  status?: "active" | "retired";
}
