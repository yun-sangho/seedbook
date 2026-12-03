/**
 * @file ui:snackbar
 * @requires @seed-design/react@^2.0.0 || ^3.0.0
 **/

"use client";

import * as React from "react";
import IconCheckmarkCircleFill from "@karrotmarket/react-monochrome-icon/IconCheckmarkCircleFill";
import IconExclamationmarkCircleFill from "@karrotmarket/react-monochrome-icon/IconExclamationmarkCircleFill";
import {
  type CreateSnackbarOptions as SeedCreateSnackbarOptions,
  Snackbar as SeedSnackbar,
  useSnackbarAdapter as useSeedSnackbarAdapter,
  useSnackbarContext,
} from "@seed-design/react";
import { m } from "@seedbook/domain/copy";

export interface SnackbarProviderProps extends SeedSnackbar.RootProviderProps {}

export const SnackbarProvider = (props: SnackbarProviderProps) => {
  const { children, ...otherProps } = props;
  return (
    <SeedSnackbar.RootProvider {...otherProps}>
      {children}
      {/* 네이티브 탭바는 웹뷰 밖이라 SnackbarAvoidOverlap 이 모른다 — 그 높이(`lib/native/tab-bar.ts`)보다 위에 띄운다. */}
      <SeedSnackbar.Region
        style={{
          bottom:
            "max(calc(var(--seed-safe-area-bottom) + var(--snackbar-region-offset, 0px)), var(--app-tab-bar-inset, 0px))",
        }}
      >
        <SeedSnackbar.Renderer />
      </SeedSnackbar.Region>
    </SeedSnackbar.RootProvider>
  );
};

export interface SnackbarProps extends Omit<SeedSnackbar.RootProps, "children" | "asChild"> {
  /**
   * 스낵바에 표시할 메시지
   */
  message: string;

  /**
   * 스낵바에 표시할 액션 버튼의 라벨
   */
  actionLabel?: string;

  /**
   * 액션 버튼 클릭 시 호출되는 콜백
   */
  onAction?: () => void;
}

/**
 * @see https://seed-design.io/react/components/snackbar
 */
export const Snackbar = React.forwardRef<HTMLDivElement, SnackbarProps>(
  ({ variant = "default", message, actionLabel, onAction, ...otherProps }, ref) => {
    return (
      <SeedSnackbar.Root ref={ref} variant={variant} {...otherProps}>
        {variant !== "default" && (
          <SeedSnackbar.PrefixIcon
            svg={
              variant === "positive" ? (
                <IconCheckmarkCircleFill />
              ) : variant === "critical" ? (
                <IconExclamationmarkCircleFill />
              ) : null
            }
          />
        )}
        <SeedSnackbar.Content>
          <SeedSnackbar.Message>{message}</SeedSnackbar.Message>
          {actionLabel && (
            <SeedSnackbar.ActionButton onClick={onAction}>{actionLabel}</SeedSnackbar.ActionButton>
          )}
        </SeedSnackbar.Content>
        <SeedSnackbar.HiddenCloseButton>{m.common_close()}</SeedSnackbar.HiddenCloseButton>
      </SeedSnackbar.Root>
    );
  }
);
Snackbar.displayName = "Snackbar";

// TODO: re-export is ugly; should we namespace CreateSnackbarOptions into Snackbar?
export interface CreateSnackbarOptions extends SeedCreateSnackbarOptions {}

export const useSnackbarAdapter = useSeedSnackbarAdapter;

export type SnackbarAvoidOverlapProps = SeedSnackbar.AvoidOverlapProps;

/** `SnackbarProvider` 밖(테스트에서 화면만 그릴 때 등)에서는 피하지 않고 그대로 그린다. */
export const SnackbarAvoidOverlap = (props: SnackbarAvoidOverlapProps) => {
  const context = useSnackbarContext({ strict: false });
  if (!context) return props.children;
  return <SeedSnackbar.AvoidOverlap {...props} />;
};

/**
 * This file is a snippet from SEED Design, helping you get started quickly with @seed-design/* packages.
 * You can extend this snippet however you want.
 */
