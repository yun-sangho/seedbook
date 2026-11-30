import type { Metadata } from "next";
import { Icon, Text, VStack } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";
import { WifiOff } from "lucide-react";
import { RetryWhenOnline } from "./retry-when-online";

export function generateMetadata(): Metadata {
  return { title: m.site_offline_meta_title(), robots: { index: false } };
}

/**
 * 서비스 워커(app/sw.ts) 가 precache 해 두었다가 네비게이션이 네트워크 실패로
 * 끝나면 대신 보여주는 페이지. 인증·데이터가 필요 없는 정적 페이지여야 한다.
 */
export default function OfflinePage() {
  return (
    <main className="flex h-full w-full items-center justify-center p-x6">
      <VStack align="center" gap="x8">
        <VStack align="center" gap="x4" className="text-center break-keep">
          <Icon svg={<WifiOff aria-hidden />} size="x10" color="fg.neutralSubtle" />
          <VStack gap="x2">
            <Text as="h1" textStyle="t8Bold">
              {m.site_offline_title()}
            </Text>
            <Text as="p" textStyle="t5Regular" color="fg.neutralMuted">
              {m.site_offline_online_only()}
              <br />
              {m.site_offline_check_network()}
            </Text>
          </VStack>
        </VStack>
        <RetryWhenOnline />
      </VStack>
    </main>
  );
}
