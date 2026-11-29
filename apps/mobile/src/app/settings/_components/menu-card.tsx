"use client";

import { type ReactNode, useId } from "react";
import { List } from "@mobile/seed-design/ui/list";

/** 흰 카드 섹션: 제목 + 목록. `bare` 면 children 을 목록으로 감싸지 않는다 (목록을 여럿 두거나 라디오 목록일 때). */
export function MenuCard({
  title,
  bare = false,
  children,
}: {
  title: string;
  bare?: boolean;
  children: ReactNode;
}) {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className="bg-bg-layer-default min-w-0 overflow-hidden rounded-[20px] pt-x4 pb-x2"
    >
      <h2 id={titleId} className="t5-bold text-fg-neutral px-x5 pb-x1">
        {title}
      </h2>
      {bare ? children : <List>{children}</List>}
    </section>
  );
}
