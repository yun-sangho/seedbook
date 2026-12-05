import { useCopyVersion } from "@mobile/lib/live-copy";
import {
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogRoot,
  AlertDialogTitle,
} from "@mobile/seed-design/ui/alert-dialog";
import { m } from "@seedbook/domain/copy";

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  confirmLabel?: string;
  /** 확인 버튼 모양 — 지우기·그만두기 같은 파괴적 동작(기본)이 아니면 `neutralSolid`. */
  confirmVariant?: "criticalSolid" | "neutralSolid";
  onConfirm: () => void;
}

/** 동작 확인 (기본은 파괴적 동작). 모바일에서 `window.confirm` 대신 쓴다. */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  confirmVariant = "criticalSolid",
  onConfirm,
}: ConfirmDialogProps) {
  useCopyVersion();
  return (
    <AlertDialogRoot open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          {description && <AlertDialogDescription>{description}</AlertDialogDescription>}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <div className="flex w-full gap-x2">
            <AlertDialogAction variant="neutralWeak" size="large" flexGrow>
              {m.common_cancel()}
            </AlertDialogAction>
            <AlertDialogAction variant={confirmVariant} size="large" flexGrow onClick={onConfirm}>
              {confirmLabel ?? m.common_delete()}
            </AlertDialogAction>
          </div>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialogRoot>
  );
}
