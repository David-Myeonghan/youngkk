const digest = async (text: string): Promise<Uint8Array> =>
  new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));

/**
 * `Authorization: Bearer <토큰>` 이 expected 와 같은지. 서버 토큰이 비었거나 없으면 늘 false 다(빈 토큰으로 열리지 않게).
 * 두 값을 해시한 뒤 끝까지 비교해, 맞는 글자 수에 따라 걸리는 시간이 달라지지 않게 한다.
 */
export const isAuthorized = async (request: Request, expected: string | undefined): Promise<boolean> => {
  if (typeof expected !== "string" || expected === "") return false;
  const header = request.headers.get("Authorization") ?? "";
  const match = /^bearer ([^\s]+)$/i.exec(header);
  if (match === null) return false;
  const [given, want] = await Promise.all([digest(match[1]), digest(expected)]);
  let diff = 0;
  for (let i = 0; i < want.length; i += 1) diff |= given[i] ^ want[i];
  return diff === 0;
};
