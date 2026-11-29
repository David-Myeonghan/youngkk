"use client";
import * as t from "../../textPage.css";

// 단어를 읽다 서버가 실패했을 때(DB 가 죽고 캐시에도 없을 때) 보이는 화면. Next 는 오류 화면의 상태 번호를 정하게 해 주지 않는다.
// 퀴즈(/)로 가는 링크는 두지 않는다(앱 안 웹뷰에서도 열린다).
export default function WordError() {
  return (
    <main className={t.page}>
      <h1 className={t.title}>지금은 말을 불러오지 못했어요</h1>
      <p className={t.section}>잠시 뒤 다시 열어 주세요.</p>
    </main>
  );
}
