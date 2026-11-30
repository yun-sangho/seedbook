"use client";

import { useEffect } from "react";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import { m } from "@seedbook/domain/copy";

/** 다시 시도 버튼 + 연결이 돌아오면 자동 새로고침. */
export function RetryWhenOnline() {
  useEffect(() => {
    const reload = () => window.location.reload();
    window.addEventListener("online", reload);
    return () => window.removeEventListener("online", reload);
  }, []);

  return (
    <ActionButton variant="neutralSolid" onClick={() => window.location.reload()}>
      {m.common_retry()}
    </ActionButton>
  );
}
