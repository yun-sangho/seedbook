"use client";

import { type Theme, useTheme } from "@mobile/components/theme-provider";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { List, ListRadioItem } from "@mobile/seed-design/ui/list";
import { Radiomark } from "@mobile/seed-design/ui/radio-group";
import { List as SeedList } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";

const THEMES: Theme[] = ["system", "light", "dark"];

export const THEME_LABEL: Record<Theme, () => string> = {
  system: m.settings_theme_system,
  light: m.settings_theme_light,
  dark: m.settings_theme_dark,
};

/** 설정 → 화면 모드. 기기 설정에 맞추기(기본)·밝게·어둡게. 고르면 바로 바뀌고 이 기기에 남는다. */
export function ThemeSettingsMobile() {
  useCopyVersion();
  const { theme, setTheme } = useTheme();
  return (
    <div className="pb-x6">
      <List asChild>
        <SeedList.RadioRoot
          value={theme}
          onValueChange={(value) => setTheme(value as Theme)}
          aria-label={m.settings_theme_title()}
        >
          {THEMES.map((option) => (
            <ListRadioItem
              key={option}
              value={option}
              title={THEME_LABEL[option]()}
              detail={option === "system" ? m.settings_theme_system_detail() : undefined}
              suffix={<Radiomark tone="neutral" size="large" />}
            />
          ))}
        </SeedList.RadioRoot>
      </List>
    </div>
  );
}
