import * as t from "../../textPage.css";
import { StoreLine } from "./StoreLine";

// 단어 페이지의 404. 2026-12-08 이전 앱 판은 이 페이지를 앱 안 웹뷰로 여므로 퀴즈(/)로 가는 링크를 두지 않는다(app/not-found.tsx 와 다른 점).
// 앱 받기 줄(StoreLine)은 둔다: 내린 단어의 옛 공유 링크가 여기로 온다.
export default function WordNotFound() {
  return (
    <main className={t.page}>
      <h1 className={t.title}>찾는 말이 없어요</h1>
      <p className={t.section}>아직 올라오지 않았거나 내려간 말이에요.</p>
      <StoreLine />
    </main>
  );
}
