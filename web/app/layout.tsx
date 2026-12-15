import "../src/styles/theme.css";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { APP_STORE } from "../server/landing";

// Safari 스마트 앱 배너(apple-itunes-app). 앱을 팔지 않는 지역 · 기기에서는 Safari 가 띄우지 않는다(Apple 문서).
export const metadata: Metadata = {
  title: "모래",
  referrer: "no-referrer",
  ...(APP_STORE.live ? { itunes: { appId: APP_STORE.id } } : {}),
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f4fa" },
    { media: "(prefers-color-scheme: dark)", color: "#15131d" },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
