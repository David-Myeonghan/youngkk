/** 한 번 울리는 신호. 여러 번 fire 해도 done 은 한 번 풀린다. */
export function createSignal(): { done: Promise<void>; fire: () => void } {
  let fire = (): void => undefined;
  const done = new Promise<void>((resolve) => {
    fire = () => resolve();
  });
  return { done, fire };
}
