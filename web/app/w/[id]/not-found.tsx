import * as t from "../../textPage.css";
import { StoreLine } from "./StoreLine";

// 단어 페이지의 404. 앱 안 웹뷰에서도 열리므로 퀴즈(/)로 가는 링크를 두지 않는다(app/not-found.tsx 와 다른 점).
export default function WordNotFound() {
  return (
    <main className={t.page}>
      <h1 className={t.title}>찾는 말이 없어요</h1>
      <p className={t.section}>아직 올라오지 않았거나 내려간 말이에요.</p>
      <StoreLine />
    </main>
  );
}
