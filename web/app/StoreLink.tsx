import type { Landing } from "../server/landing";

/** 스토어 안내 한 줄을 그린다: href 가 있으면 링크, null 이면 글만. 소개 페이지(/)와 단어 페이지의 StoreLine 이 같이 쓴다. */
export function StoreLink({ store }: { store: Landing["store"] }) {
  return store.href === null ? store.text : <a href={store.href}>{store.text}</a>;
}
