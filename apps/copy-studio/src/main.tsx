import "./studio.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app";

// 시스템 화면 모드를 따른다 (shadcn 의 .dark).
const dark = window.matchMedia("(prefers-color-scheme: dark)");
const applyScheme = () => document.documentElement.classList.toggle("dark", dark.matches);
applyScheme();
dark.addEventListener("change", applyScheme);

const container = document.getElementById("root");
if (!container) throw new Error("#root 가 없다 (index.html)");
createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>
);
