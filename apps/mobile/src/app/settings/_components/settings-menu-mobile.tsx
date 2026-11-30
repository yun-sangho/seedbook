"use client";

import { useEffect, useState } from "react";
import {
  IconArrow2ClockwiseCircularLine,
  IconArrowLeftBracketRightLine,
  IconBellLine,
  IconChevronRightLine,
  IconDocumentLine,
  IconDocumentTrayLine,
  IconKeyholeShieldLine,
  IconMoonLine,
  IconPlusSquareLine,
  IconTrashcanLine,
} from "@karrotmarket/react-monochrome-icon";
import { useLegalNotices } from "@mobile/components/consent-gate";
import { BiometricSettingItem } from "@mobile/components/mobile/biometric-login";
import { SessionUserAvatar, useSessionUser } from "@mobile/components/mobile/profile-menu";
import { useTheme } from "@mobile/components/theme-provider";
import { separateStorageNotice } from "@mobile/features/settings/utils/storage-notice";
import { usePwaInstallState } from "@mobile/hooks/use-pwa-install";
import { koreanDate, legalDocuments } from "@mobile/lib/legal-documents";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { notificationsSupported } from "@mobile/lib/native/dev-notifications";
import { signOutAndReload } from "@mobile/lib/sign-out";
import { getStorageMode, type StorageMode } from "@mobile/lib/storage-mode";
import { List, ListButtonItem, ListItem } from "@mobile/seed-design/ui/list";
import { Icon } from "@seed-design/react";
import { ANONYMOUS_USER_NAME } from "@seedbook/domain/anonymous-identity";
import { m } from "@seedbook/domain/copy";
import { useFlow } from "@stackflow/react";
import { AppVersionItem } from "./app-version-item";
import { MENU_CARD_CLASS, MenuCard } from "./menu-card";
import { THEME_LABEL } from "./theme-settings-mobile";

const chevron = <Icon svg={<IconChevronRightLine />} size="x5" color="fg.neutralSubtle" />;

const STORAGE_MODE_LABEL: Record<StorageMode, () => string> = {
  local: m.settings_storage_local_title,
  cloud: m.settings_storage_cloud_title,
};

/**
 * 설정 메뉴 (하단 탭 "내 정보"). 회색 바탕에 프로필 카드 → 앱 · 데이터 · 계정 · 정보 카드.
 * 하위 설정은 화면을 push 하고(꺾쇠), 바로 실행되는 항목(로그아웃·앱 잠금 등)은 꺾쇠가 없다.
 */
export function SettingsMenuMobile() {
  useCopyVersion();
  const { push } = useFlow();
  const user = useSessionUser();
  const legalNotices = useLegalNotices();
  const { mode: installMode, install, isIOS, isNativeApp } = usePwaInstallState();
  const { theme } = useTheme();
  // 저장 위치는 기기 저장소에서 읽는다 (SSR 과 어긋나지 않게 마운트 뒤에).
  const [storageMode, setStorageMode] = useState<StorageMode | null>(null);
  useEffect(() => setStorageMode(getStorageMode()), []);
  // 알림은 네이티브 앱에서 받는다 (dev 서버 브라우저는 흉내, `notificationsSupported`).
  const [notifications, setNotifications] = useState(false);
  useEffect(() => setNotifications(notificationsSupported(window.navigator.userAgent)), []);

  const storageNotice = storageMode && separateStorageNotice({ isIOS, isNativeApp, storageMode });

  return (
    <div className="flex flex-col gap-x3 px-x4 pt-x4 pb-x8">
      <div className={`${MENU_CARD_CLASS} py-x2`}>
        <List>
          <ListButtonItem
            prefix={<SessionUserAvatar size={56} />}
            title={user?.name || ANONYMOUS_USER_NAME}
            detail={m.settings_menu_profile_edit()}
            suffix={chevron}
            onClick={() => push("Profile", {})}
          />
        </List>
      </div>

      <MenuCard title={m.settings_menu_section_app()}>
        {installMode === "prompt" && (
          <ListButtonItem
            prefix={<Icon svg={<IconPlusSquareLine />} />}
            title={m.settings_menu_install_title()}
            detail={m.settings_menu_install_detail()}
            onClick={() => void install()}
          />
        )}
        {installMode === "ios-manual" && (
          <ListItem
            prefix={<Icon svg={<IconPlusSquareLine />} />}
            title={m.settings_menu_install_title()}
            detail={m.settings_menu_install_ios_detail()}
          />
        )}
        <BiometricSettingItem />
        {/* 알림은 네이티브 앱에서만 받는다 (클라우드 저장일 때). */}
        {notifications && (
          <ListButtonItem
            prefix={<Icon svg={<IconBellLine />} />}
            title={m.settings_menu_notifications_title()}
            detail={
              storageMode === "local"
                ? m.settings_menu_notifications_local_detail()
                : m.settings_menu_notifications_detail()
            }
            suffix={chevron}
            onClick={() => push("Notifications", {})}
          />
        )}
        <ListButtonItem
          prefix={<Icon svg={<IconMoonLine />} />}
          title={m.settings_theme_title()}
          detail={THEME_LABEL[theme]()}
          suffix={chevron}
          onClick={() => push("Theme", {})}
        />
      </MenuCard>

      <MenuCard title={m.settings_menu_section_data()}>
        <ListButtonItem
          prefix={<Icon svg={<IconArrow2ClockwiseCircularLine />} />}
          title={m.settings_menu_storage_title()}
          detail={
            storageMode
              ? [STORAGE_MODE_LABEL[storageMode](), storageNotice].filter(Boolean).join(" · ")
              : undefined
          }
          suffix={chevron}
          onClick={() => push("StorageMode", {})}
        />
        <ListButtonItem
          prefix={<Icon svg={<IconDocumentTrayLine />} />}
          title={m.settings_menu_backup_title()}
          detail={m.settings_menu_backup_detail()}
          suffix={chevron}
          onClick={() => push("DataBackup", {})}
        />
      </MenuCard>

      <MenuCard title={m.settings_menu_section_account()}>
        <ListButtonItem
          prefix={<Icon svg={<IconKeyholeShieldLine />} />}
          title={m.settings_menu_login_methods_title()}
          detail={m.settings_menu_login_methods_detail()}
          suffix={chevron}
          onClick={() => push("LoginMethods", {})}
        />
        <ListButtonItem
          prefix={<Icon svg={<IconArrowLeftBracketRightLine />} />}
          title={m.settings_menu_sign_out()}
          onClick={signOutAndReload}
        />
        <ListButtonItem
          prefix={<Icon svg={<IconTrashcanLine />} />}
          title={m.settings_menu_delete_account()}
          suffix={chevron}
          onClick={() => push("DeleteAccount", {})}
        />
      </MenuCard>

      <MenuCard title={m.settings_menu_section_info()}>
        {legalDocuments().map(({ id, title }) => {
          // 시행일 전 개정이 있으면 함께 알린다 (홈 배너를 닫아도 여기엔 남는다).
          const notice = legalNotices.find((n) => n.document === id);
          return (
            <ListButtonItem
              key={id}
              prefix={<Icon svg={<IconDocumentLine />} />}
              title={title}
              detail={
                notice
                  ? m.settings_menu_legal_changes({ date: koreanDate(notice.effectiveDate) })
                  : undefined
              }
              suffix={chevron}
              onClick={() => push(id === "terms" ? "Terms" : "Privacy", {})}
            />
          );
        })}
        <AppVersionItem />
      </MenuCard>
    </div>
  );
}
