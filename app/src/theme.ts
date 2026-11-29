// 색은 web/src/styles/theme.css.ts 의 토큰 13개를 밝은 · 어두운 값 그대로 옮긴 것이다.
export const THEME = {
  light: {
    background: "#f5f4fa",
    surface: "#ffffff",
    sunken: "#ebe9f3",
    line: "#d9d5e8",
    text: "#17142a",
    muted: "#5d5873",
    accent: "#5432e6",
    accentSoft: "#e6e0ff",
    onAccent: "#ffffff",
    correct: "#13784a",
    correctSoft: "#ddf3e7",
    wrong: "#bf2f2c",
    wrongSoft: "#fbe3e1",
  },
  dark: {
    background: "#15131d",
    surface: "#211e2d",
    sunken: "#272436",
    line: "#383349",
    text: "#f2f0f9",
    muted: "#aaa5bd",
    accent: "#a897ff",
    accentSoft: "#2f2856",
    onAccent: "#15131d",
    correct: "#5fd394",
    correctSoft: "#16342a",
    wrong: "#ff8a82",
    wrongSoft: "#3d1f22",
  },
} as const;

export type Palette = (typeof THEME)[keyof typeof THEME];

export const paletteFor = (scheme: string | null | undefined): Palette => (scheme === "dark" ? THEME.dark : THEME.light);
