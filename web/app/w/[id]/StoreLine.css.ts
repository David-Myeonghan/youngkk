import { style } from "@vanilla-extract/css";
import { vars } from "../../../src/styles/theme.css";

// div 에 건다: 글 페이지의 `${page} p { margin: 0 }` 가 p 의 바깥 여백을 지워서, 공유 버튼에 붙어 보였다.
export const storeLine = style({ marginTop: vars.space.xl });
