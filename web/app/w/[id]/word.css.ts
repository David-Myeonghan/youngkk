// 단어 페이지에만 있는 모양: 큰 단어, 뜻 말풍선, 공유 버튼 자리.
import { style } from "@vanilla-extract/css";
import { vars } from "../../../src/styles/theme.css";

export const word = style({ margin: 0, fontSize: vars.fontSize.display, lineHeight: vars.lineHeight.tight, wordBreak: "keep-all" });

export const meaning = style({
  padding: vars.space.md,
  borderRadius: vars.radius.md,
  background: vars.color.surface,
  fontSize: vars.fontSize.lg,
  fontWeight: 600,
  lineHeight: vars.lineHeight.snug,
});

export const share = style({ marginTop: vars.space.xl });
