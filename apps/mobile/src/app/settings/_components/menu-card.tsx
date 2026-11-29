"use client";

import { type ReactNode, useId } from "react";
import { List } from "@mobile/seed-design/ui/list";

/** 흰 카드 섹션: 제목 + 목록. */
export function MenuCard({ title, children }: { title: string; children: ReactNode }) {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className="bg-bg-layer-default min-w-0 overflow-hidden rounded-[20px] pt-x4 pb-x2"
    >
      <h2 id={titleId} className="t5-bold text-fg-neutral px-x5 pb-x1">
        {title}
      </h2>
      <List>{children}</List>
    </section>
  );
}
