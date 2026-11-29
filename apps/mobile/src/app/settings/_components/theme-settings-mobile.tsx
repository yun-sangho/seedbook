"use client";

import { type Theme, useTheme } from "@mobile/components/theme-provider";
import { List, ListRadioItem } from "@mobile/seed-design/ui/list";
import { Radiomark } from "@mobile/seed-design/ui/radio-group";
import { List as SeedList } from "@seed-design/react";

const THEMES: Theme[] = ["system", "light", "dark"];

export const THEME_LABEL: Record<Theme, string> = {
  system: "기기 설정에 맞추기",
  light: "밝게",
  dark: "어둡게",
};

/** 설정 → 화면 모드. 기기 설정에 맞추기(기본)·밝게·어둡게. 고르면 바로 바뀌고 이 기기에 남는다. */
export function ThemeSettingsMobile() {
  const { theme, setTheme } = useTheme();
  return (
    <div className="pb-x6">
      <List asChild>
        <SeedList.RadioRoot
          value={theme}
          onValueChange={(value) => setTheme(value as Theme)}
          aria-label="화면 모드"
        >
          {THEMES.map((option) => (
            <ListRadioItem
              key={option}
              value={option}
              title={THEME_LABEL[option]}
              detail={option === "system" ? "기기가 어두운 모드면 어둡게 보여요" : undefined}
              suffix={<Radiomark tone="neutral" size="large" />}
            />
          ))}
        </SeedList.RadioRoot>
      </List>
    </div>
  );
}
