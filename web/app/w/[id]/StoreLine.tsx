import { STORE_LINK } from "../../../server/landing";
import * as s from "./StoreLine.css";

/**
 * 단어 페이지 · 그 404 맨 아래의 앱 안내. 공유받은 링크는 카카오톡 · 인스타 안 브라우저로 많이 열리는데,
 * 그 브라우저들은 Safari 스마트 앱 배너를 띄우지 않아서 글 링크로도 둔다. 앱은 웹 페이지를 열지 않고(공유 글에만 주소가 실린다)
 * 링크를 바깥 브라우저로 넘기므로 앱 안에 이 줄이 보이지 않는다.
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
