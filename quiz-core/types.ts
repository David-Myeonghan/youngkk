export interface Word {
  id: string;
  word: string;
  meaning: string;
  examples: string[];
  origin?: string;
  funnyWrong?: string[];
  /** 뜻의 출처(https 주소). 옛 꾸러미 · 옛 저장 단어에는 없다. 모양은 quiz-state 의 parseWords 가 본다. */
  sources?: string[];
  /** 같은 뜻으로 늘여 쓰거나 바꿔 쓰는 꼴(늘여 쓴 꼴 등). 단어 화면의 「이렇게도 써요」 줄. 없으면 칸이 없다. */
  variants?: string[];
  addedAt: string;
  locale?: string;
  status?: "active" | "retired";
}
