// 단어 페이지의 「공유하기」 버튼과 그 아래 안내(복사됨 · 직접 복사할 주소).
import { style } from "@vanilla-extract/css";
import { vars } from "../../../src/styles/theme.css";

export const button = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: vars.space.sm,
  width: "100%",
  minHeight: vars.tap.choice,
  paddingBlock: vars.space.sm,
  paddingInline: vars.space.lg,
  border: "2px solid transparent",
  borderRadius: vars.radius.md,
  background: vars.color.accent,
  color: vars.color.onAccent,
  fontFamily: "inherit",
  fontSize: vars.fontSize.lg,
  fontWeight: 700,
  lineHeight: vars.lineHeight.snug,
  cursor: "pointer",
  transitionProperty: "transform, background-color, border-color",
  transitionDuration: vars.motion.fast,
  selectors: {
    "&:focus-visible": { outline: `3px solid ${vars.color.accent}`, outlineOffset: "3px" },
    "&:active:not(:disabled)": { transform: "scale(0.98)" },
    "&:disabled": { cursor: "default", opacity: 0.6 },
  },
});

export const note = style({
  marginTop: vars.space.lg,
  fontSize: vars.fontSize.md,
  fontWeight: 600,
  color: vars.color.text,
});

export const hint = style({ margin: 0, color: vars.color.muted, fontWeight: 600 });

export const url = style({
  margin: 0,
  marginTop: vars.space.sm,
  padding: vars.space.md,
  borderRadius: vars.radius.md,
  background: vars.color.sunken,
  fontWeight: 500,
  userSelect: "all",
  WebkitUserSelect: "all",
  overflowWrap: "anywhere",
  wordBreak: "break-all",
});
