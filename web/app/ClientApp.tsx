"use client";
import dynamic from "next/dynamic";

// src/main.tsx 는 불러오는 순간 document · window 를 만진다. 서버에서 그리지 않고 브라우저에서만 불러온다.
const App = dynamic(() => import("../src/main").then((m) => m.App), { ssr: false });

export default function ClientApp() {
  return <App />;
}
