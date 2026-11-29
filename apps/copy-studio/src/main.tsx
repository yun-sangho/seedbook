import "./studio.css";
import "@seed-design/css/base.css";
// 앱과 같은 브랜드 토큰 (잎 초록).
import "@mobile/seed-brand.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app";

// 시스템 화면 모드를 따른다 (SEED 색 모드).
const dark = window.matchMedia("(prefers-color-scheme: dark)");
const applyScheme = () => {
  const scheme = dark.matches ? "dark" : "light";
  document.documentElement.setAttribute("data-seed-user-color-scheme", scheme);
  document.documentElement.classList.toggle("dark", dark.matches);
};
applyScheme();
dark.addEventListener("change", applyScheme);

const container = document.getElementById("root");
if (!container) throw new Error("#root 가 없다 (index.html)");
createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>
);
