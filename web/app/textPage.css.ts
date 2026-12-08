// 서버에서 그리는 글 페이지(앱 소개 · 단어 · 지원)의 틀. 색 · 간격은 퀴즈 화면과 같은 토큰을 쓴다.
import { globalStyle, style } from "@vanilla-extract/css";
import { vars } from "../src/styles/theme.css";

export const page = style({
  maxWidth: vars.layout.maxWidth,
  marginInline: "auto",
  paddingTop: `calc(${vars.space.xl} + ${vars.safeArea.top})`,
  paddingInline: vars.space.lg,
  paddingBottom: `calc(${vars.space.xxl} + ${vars.safeArea.bottom})`,
});

export const title = style({ margin: 0, fontSize: vars.fontSize.xl, lineHeight: vars.lineHeight.tight });

export const section = style({ marginTop: vars.space.lg });

export const label = style({
  margin: 0,
  marginBottom: vars.space.xs,
  fontSize: vars.fontSize.sm,
  fontWeight: 700,
  color: vars.color.muted,
});

export const list = style({ margin: 0, paddingLeft: vars.space.lg });

globalStyle(`${page} p`, { margin: 0 });
globalStyle(`${list} li + li`, { marginTop: vars.space.xs });
globalStyle(`${page} a`, { color: vars.color.accent });
