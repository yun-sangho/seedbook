import type { ReactNode } from "react";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { m } from "@seedbook/domain/copy";

/*
 * 모바일 상세 화면 공용 조각 (계좌 상세, 포트폴리오 상세).
 * 화면 전체가 스크롤된다 — 탭 안쪽만 따로 스크롤하지 않는다.
 */

export function TabToolbar({ meta, children }: { meta?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex h-x10 items-center gap-x1 px-x4">
      {meta && (
        <span className="t3-regular text-fg-neutral-subtle min-w-0 flex-1 truncate whitespace-nowrap">
          {meta}
        </span>
      )}
      <div className="ml-auto flex items-center">{children}</div>
    </div>
  );
}

/** 편집 가능함을 알리는 밑줄 "수정" 표시. 실제 동작은 감싼 버튼/행이 맡는다. */
export function EditHint() {
  useCopyVersion();
  return (
    <span className="t3-medium text-fg-neutral-muted underline underline-offset-2" aria-hidden>
      {m.common_edit()}
    </span>
  );
}

export function EmptyLine({ children }: { children: ReactNode }) {
  return <p className="t4-regular text-fg-neutral-subtle px-x4 py-x6 text-center">{children}</p>;
}
