import type { KeyValue } from "../../../quiz-state/progress";

/** 기기 저장소가 주는 동기 읽기 · 쓰기 · 지우기. 어느 것이든 던질 수 있다. */
export interface SyncBacking {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
}

/**
 * 기기 저장소를 KeyValue 로 감싼다. 열기 · 읽기 · 쓰기 · 지우기가 던져도 앱은 죽지 않는다:
 * 쓰지 못한 키는 이번 실행 동안 메모리에 둔다(web/src/state/storage.ts 와 같은 규칙).
 * 메모리의 null 은 「지웠는데 디스크에서 못 지웠다」는 표시다.
 */
export function fallbackStore(open: () => SyncBacking): KeyValue {
  const memory = new Map<string, string | null>();
  let backing: SyncBacking | null | undefined;

  const disk = (): SyncBacking | null => {
    if (backing === undefined) {
      try {
        backing = open();
      } catch {
        backing = null;
      }
    }
    return backing;
  };

  return {
    get(key) {
      if (memory.has(key)) return memory.get(key) ?? null;
      const d = disk();
      if (d === null) return null;
      try {
        return d.get(key);
      } catch {
        return null;
      }
    },
    set(key, value) {
      const d = disk();
      if (d !== null) {
        try {
          d.set(key, value);
          memory.delete(key);
          return;
        } catch {
          // 이 키만 메모리에 둔다
        }
      }
      memory.set(key, value);
    },
    remove(key) {
      memory.delete(key);
      const d = disk();
      if (d === null) return;
      try {
        d.remove(key);
      } catch {
        memory.set(key, null);
      }
    },
  };
}
