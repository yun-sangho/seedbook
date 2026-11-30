/**
 * @file ui:page-banner
 * @requires @seed-design/react@^2.0.0 || ^3.0.0
 **/

"use client";

import * as React from "react";
import { IconChevronRightLine } from "@karrotmarket/react-monochrome-icon"; // "@daangn/react-monochrome-icon"과 동일합니다.
import { PrefixIcon, PageBanner as SeedPageBanner, SuffixIcon } from "@seed-design/react";

export interface PageBannerProps
  extends Omit<
    SeedPageBanner.RootProps,
    "children" | "title" | "asChild" | "open" | "defaultOpen" | "onDismiss"
  > {
  prefixIcon?: React.ReactNode;

  title?: React.ReactNode;

  description: React.ReactNode;

  suffix?: React.ReactNode;
}

/**
 * @see https://seed-design.io/react/components/page-banner
 */
export const PageBanner = React.forwardRef<
  React.ElementRef<typeof SeedPageBanner.Root>,
  PageBannerProps
>(({ prefixIcon, title, description, suffix, ...otherProps }, ref) => {
  return (
    <SeedPageBanner.Root ref={ref} {...otherProps}>
      {prefixIcon && <PrefixIcon svg={prefixIcon} />}
      <SeedPageBanner.Content>
        <SeedPageBanner.Body>
          {title && <SeedPageBanner.Title>{title}</SeedPageBanner.Title>}
          <SeedPageBanner.Description>{description}</SeedPageBanner.Description>
        </SeedPageBanner.Body>
        {suffix}
      </SeedPageBanner.Content>
    </SeedPageBanner.Root>
  );
});
PageBanner.displayName = "PageBanner";

export interface PageBannerButtonProps extends SeedPageBanner.ButtonProps {}

export const PageBannerButton = SeedPageBanner.Button;

export interface ActionablePageBannerProps
  extends Omit<
    SeedPageBanner.RootProps,
    "children" | "title" | "asChild" | "open" | "defaultOpen" | "onDismiss"
  > {
  prefixIcon?: React.ReactNode;

  title?: React.ReactNode;

  description: React.ReactNode;
}

/**
 * @see https://seed-design.io/react/components/page-banner
 */
export const ActionablePageBanner = React.forwardRef<
  React.ElementRef<typeof SeedPageBanner.Root>,
  ActionablePageBannerProps
>(({ prefixIcon, title, description, ...otherProps }, ref) => {
  return (
    <SeedPageBanner.Root ref={ref} {...otherProps} asChild>
      <button type="button">
        {prefixIcon && <PrefixIcon svg={prefixIcon} />}
        <SeedPageBanner.Content>
          <SeedPageBanner.Body>
            {title && <SeedPageBanner.Title>{title}</SeedPageBanner.Title>}
            <SeedPageBanner.Description>{description}</SeedPageBanner.Description>
          </SeedPageBanner.Body>
        </SeedPageBanner.Content>
        <SuffixIcon svg={<IconChevronRightLine />} />
      </button>
    </SeedPageBanner.Root>
  );
});
ActionablePageBanner.displayName = "ActionablePageBanner";

// Seedbook: DismissiblePageBanner 는 쓰는 곳이 없어 뺐다 (필요하면 `pnpm dlx @seed-design/cli@latest add ui:page-banner` 로 다시 받는다).

/**
 * This file is a snippet from SEED Design, helping you get started quickly with @seed-design/* packages.
 * You can extend this snippet however you want.
 */
