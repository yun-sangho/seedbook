"use client";

import { type ReactNode, useEffect, useId } from "react";
import {
  syncNotificationSettings,
  useNotificationSettingsStore,
} from "@mobile/features/notifications/stores/notification-settings-store";
import { usePortfolioStore } from "@mobile/features/portfolio/stores/portfolio-store";
import { describeDriftRuleShort } from "@mobile/features/portfolio/utils/drift-percent";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { getStorageMode } from "@mobile/lib/storage-mode";
import { List, ListRadioItem, ListSwitchItem } from "@mobile/seed-design/ui/list";
import { ListHeader } from "@mobile/seed-design/ui/list-header";
import { Radiomark } from "@mobile/seed-design/ui/radio-group";
import { Switchmark } from "@mobile/seed-design/ui/switch";
import { List as SeedList } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";
import {
  DRIFT_REPEATS,
  type DriftRepeat,
  driftRepeatLabel,
  plantNotificationLabel,
} from "@seedbook/domain/notifications";

/** List Header 로 묶은 목록 하나 (SEED List 가이드 "List Header 로 묶어서 사용하기"). */
function Section({ title, children }: { title: string; children: (titleId: string) => ReactNode }) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="pt-x4">
      <ListHeader id={titleId} variant="boldSolid">
        {title}
      </ListHeader>
      {children(titleId)}
    </section>
  );
}

/**
 * 알림 설정 → 포트폴리오 → 알림 기준. 비중 이탈은 벗어난 날 바로 알리고, 여기서는 계속 벗어나 있으면 다시 받을지
 * ("알림 반복", SEED List + Radiomark — 반복 안 함·매일·3일마다·7일마다)와 포트폴리오별로 받을지(스위치, 처음엔 모두 켬)를 고른다.
 * 벗어났는지는 포트폴리오마다 정한 기준(포트폴리오 화면)으로 본다.
 */
export function DriftNotificationSettingsMobile() {
  useCopyVersion();
  const settings = useNotificationSettingsStore();
  const portfolios = usePortfolioStore((s) => s.portfolios);
  useEffect(() => {
    if (getStorageMode() === "cloud") void syncNotificationSettings();
  }, []);

  const muted = new Set(settings.mutedPortfolioIds);
  const setPortfolioNotify = (portfolioId: string, notify: boolean) => {
    const others = settings.mutedPortfolioIds.filter((id) => id !== portfolioId);
    settings.update({ mutedPortfolioIds: notify ? others : [...others, portfolioId] });
  };

  return (
    <div className="pb-x6">
      <p className="t4-regular text-fg-neutral-muted px-x4 pt-x4">{m.settings_drift_intro()}</p>
      <Section title={m.settings_drift_repeat_section()}>
        {(titleId) => (
          <List asChild>
            <SeedList.RadioRoot
              value={settings.driftRepeat}
              onValueChange={(value) => settings.update({ driftRepeat: value as DriftRepeat })}
              aria-labelledby={titleId}
            >
              {DRIFT_REPEATS.map((repeat) => (
                <ListRadioItem
                  key={repeat}
                  value={repeat}
                  title={driftRepeatLabel(repeat)}
                  suffix={<Radiomark tone="neutral" size="large" />}
                />
              ))}
            </SeedList.RadioRoot>
          </List>
        )}
      </Section>
      {portfolios.length > 0 && (
        <Section title={m.settings_drift_by_portfolio_section()}>
          {() => (
            <List>
              {portfolios.map((portfolio) => (
                <ListSwitchItem
                  key={portfolio.id}
                  suffix={<Switchmark />}
                  title={plantNotificationLabel(portfolio.plantName, portfolio.name)}
                  detail={m.settings_drift_portfolio_detail({
                    rule: describeDriftRuleShort(portfolio),
                  })}
                  checked={!muted.has(portfolio.id)}
                  onCheckedChange={(notify) => setPortfolioNotify(portfolio.id, notify)}
                />
              ))}
            </List>
          )}
        </Section>
      )}
    </div>
  );
}
