import { shuffled, type Rng } from "./rng";
import type { Word } from "./types";

/** 문제는 늘 단어를 보여 주고 뜻을 고르게 한다. 웹과 앱이 이 글로 묻는다. */
export const QUESTION_ASK = "이 말, 무슨 뜻일까요?";

export interface Question {
  wordId: string;
  /** 보여 주는 단어. */
  prompt: string;
  /** 고를 뜻들. */
  choices: string[];
  answerIndex: number;
  hasFunnyWrong: boolean;
}

export interface QuestionOptions {
  rng: Rng;
  funnyWrong: boolean;
}

const CHOICE_COUNT = 4;

export function makeQuestion(target: Word, pool: Word[], opts: QuestionOptions): Question {
  const { rng } = opts;
  const answer = target.meaning;

  const taken = new Set<string>([answer]);
  const wrong: string[] = [];
  const addWrong = (text: string): boolean => {
    if (taken.has(text) || wrong.length >= CHOICE_COUNT - 1) return false;
    taken.add(text);
    wrong.push(text);
    return true;
  };

  let hasFunnyWrong = false;
  if (opts.funnyWrong) {
    for (const funny of shuffled(target.funnyWrong ?? [], rng)) {
      if (addWrong(funny)) {
        hasFunnyWrong = true;
        break;
      }
    }
  }

  for (const other of shuffled(
    pool.filter((w) => w.id !== target.id && w.word !== target.word),
    rng,
  )) {
    addWrong(other.meaning);
  }

  const choices = shuffled([answer, ...wrong], rng);
  return { wordId: target.id, prompt: target.word, choices, answerIndex: choices.indexOf(answer), hasFunnyWrong };
}
