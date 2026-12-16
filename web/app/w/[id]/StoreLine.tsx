import { STORE_LINK } from "../../../server/landing";
import * as s from "./StoreLine.css";

/**
 * 단어 페이지 · 그 404 맨 아래의 앱 안내. 공유받은 링크는 카카오톡 · 인스타 안 브라우저로 많이 열리는데,
 * 그 브라우저들은 Safari 스마트 앱 배너를 띄우지 않아서 글 링크로도 둔다. 2026-12-08 뒤의 앱(스토어 판 포함)은 웹뷰가 없어
 * 앱 안에 이 줄이 보이지 않는다. 그 전 TestFlight 판의 웹뷰에는 보이고, 누르면 기기 브라우저로 나간다(README 「단어 페이지」).
 */
export function StoreLine() {
  return (
    <div className={s.storeLine} data-testid="store-line">
      <p>
        요즘 말 퀴즈 앱 「모래」{" "}
        {STORE_LINK.href === null ? STORE_LINK.text : <a href={STORE_LINK.href}>{STORE_LINK.text}</a>}
      </p>
    </div>
  );
}
