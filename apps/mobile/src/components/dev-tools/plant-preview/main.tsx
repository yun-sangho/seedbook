import "@mobile/globals.css";
import "@seed-design/css/base.css";
import "@mobile/seed-brand.css";
import { StrictMode } from "react";
import { ThemeProvider } from "@mobile/components/theme-provider";
import { createRoot } from "react-dom/client";
import { PlantPreview } from "./plant-preview";

/**
 * 포트폴리오 식물 3D 시안 (dev 전용, `/dev/plant-preview`). 앱 dev 서버가 `dev/plant-preview.html` 로 준다
 * (`vite.config.ts`) — 앱 빌드(`index.html` 하나)에는 들어가지 않는다.
 */
const root = document.getElementById("root");
if (!root) throw new Error("#root 가 없다");
createRoot(root).render(
  <StrictMode>
    <ThemeProvider>
      <div className="bg-bg-layer-default text-fg-neutral h-full w-full overflow-y-auto">
        <PlantPreview />
      </div>
    </ThemeProvider>
  </StrictMode>
);
