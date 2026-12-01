import "./globals.css";
import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { headers } from "next/headers";
import { CSP_NONCE_HEADER } from "@mobile/lib/csp";
import { cn } from "@mobile/lib/utils";
import { m } from "@seedbook/domain/copy";
import { ThemeProvider } from "next-themes";

const geist = Geist({ subsets: ["latin"] });

export function generateMetadata(): Metadata {
  return { title: m.site_meta_app_title(), description: m.site_meta_app_description() };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // proxy.ts 가 요청마다 만든 CSP nonce. next-themes 의 인라인 스크립트에 붙인다.
  // (앱 SPA 는 스크립트를 그리지 않는 자체 provider — `@mobile/components/theme-provider`.)
  const nonce = (await headers()).get(CSP_NONCE_HEADER) ?? undefined;
  return (
    <html lang="ko" suppressHydrationWarning>
      <head />
      <body className={cn(geist.className, "w-screen h-screen")}>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
          nonce={nonce}
        >
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
