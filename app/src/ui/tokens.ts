import { useColorScheme } from "react-native";
import { paletteFor, type Palette } from "../theme";

// 간격 · 둥글기 · 글자 크기는 web/src/styles/theme.css.ts 의 값을 pt 로 옮긴 것이다.
// 웹의 clamp() 크기(prompt · display)는 폰 폭(390pt 안팎)에서 웹이 그리는 값으로 고정했다.
export const SPACE = { xs: 4, sm: 8, md: 16, lg: 24, xl: 40, xxl: 64 } as const;
export const RADIUS = { sm: 8, md: 14, lg: 24, tail: 6, pill: 999 } as const;
export const FONT = { xs: 12, sm: 14, md: 16, lg: 20, xl: 28, prompt: 28, display: 56 } as const;
export const TAP = { min: 48, choice: 56 } as const;

/** 기기 글자 크기 설정을 따르되 이 배수에서 멈춘다. 이보다 크면 보기 넷이 한 화면에 안 들어간다. */
export const MAX_FONT_SCALE = 1.6;
/** 이미 큰 글(제목 · 점수)은 더 키우면 한 줄에 못 들어가 덜 키운다. */
export const DISPLAY_FONT_SCALE = 1.2;

export const usePalette = (): Palette => paletteFor(useColorScheme());
