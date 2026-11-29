export type { Word, WordStatus } from "./word-rules";
export interface LoadedWord { path: string; folderLocale: string; fileName: string; data: unknown }
export interface LoadedConfig { path: string; fileName: string; data: unknown; parseError?: string }
export interface Problem { file: string; rule: string; message: string }
export interface CheckContext {
  words: LoadedWord[];
  configs?: LoadedConfig[];           // config/remote/<로케일>.json
  banned: Record<string, readonly string[]>;   // locale → 금지어
  changedFiles: string[];             // PR 이 바꾼 파일
  deletedFiles: string[];             // PR 이 지운 파일
  root?: string;                      // 있으면 임시 폴더에 실제로 묶어 본다
  isBot: boolean;                     // head 브랜치가 auto/ 로 시작
}
export const P = (file: string, rule: string, message: string): Problem => ({ file, rule, message });
