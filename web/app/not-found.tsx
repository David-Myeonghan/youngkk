import type { Metadata } from "next";

export const metadata: Metadata = { title: "찾는 화면이 없어요 · 뭔말이야" };

// 스크립트 없이도 읽히게 서버에서 글만 그린다. 앱(#root)은 불러오지 않는다.
export default function NotFound() {
  return (
    <main style={{ maxWidth: "32rem", margin: "0 auto", padding: "3rem 1.25rem", lineHeight: 1.6 }}>
      <h1>찾는 화면이 없어요</h1>
      <p>주소가 바뀌었거나 없는 화면이에요.</p>
      <p>
        <a href="/">← 뭔말이야로 돌아가기</a>
      </p>
    </main>
  );
}
