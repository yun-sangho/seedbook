"use client";

import { type ReactNode, useId } from "react";
import { List } from "@mobile/seed-design/ui/list";
import { ListHeader } from "@mobile/seed-design/ui/list-header";

/** 둥근 카드 (SEED List 의 Border Radius 예시처럼 List 를 감싸는 바탕). */
export const MENU_CARD_CLASS = "bg-bg-layer-default min-w-0 overflow-hidden rounded-r5";

/** 흰 카드 섹션: 제목(List Header) + 목록. `bare` 면 children 을 목록으로 감싸지 않는다 (목록을 여럿 두거나 라디오 목록일 때). */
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
    <section aria-labelledby={titleId} className={`${MENU_CARD_CLASS} pt-x2 pb-x2`}>
      <ListHeader as="h2" id={titleId} variant="boldSolid">
        {title}
      </ListHeader>
      {bare ? children : <List>{children}</List>}
    </section>
  );
}
