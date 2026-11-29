export interface LoadedConfig { path: string; fileName: string; data: unknown; parseError?: string }
export interface Problem { file: string; rule: string; message: string }
export const P = (file: string, rule: string, message: string): Problem => ({ file, rule, message });
