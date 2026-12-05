import { useEffect, useRef } from "react";

/**
 * 돌려준 ref 의 요소가 화면에 들어오면 `onVisible` 을 부른다 (목록 끝에서 다음 쪽 받기 — 알림함·기록 "전체").
 * `enabled` 가 false 면 보지 않고, 다시 true 가 되면 다시 본다 (받은 뒤에도 끝이 보이면 또 부른다).
 * IntersectionObserver 가 없으면 아무것도 하지 않는다.
 */
export function useWhenVisible(onVisible: () => void, enabled: boolean) {
  const ref = useRef<HTMLDivElement | null>(null);
  const latest = useRef(onVisible);
  latest.current = onVisible;
  useEffect(() => {
    const node = ref.current;
    if (!enabled || !node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) latest.current();
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [enabled]);
  return ref;
}
