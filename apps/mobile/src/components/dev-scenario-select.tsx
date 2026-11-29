"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@mobile/lib/api-client";

/** 서버가 기본으로 쓰는 dev 시나리오 (`apps/web/server/dev-scenarios`). */
export const DEV_DEFAULT_SCENARIO = "dev";

interface DevScenarioOption {
  name: string;
  label: string;
  description: string;
}

/**
 * 개발용 빠른 로그인으로 들어갈 dev 시나리오 사용자 (dev 빌드의 로그인 화면에만 보인다). 목록은 서버가 준다
 * (`GET /api/auth/dev-login`) — 받지 못하면 아무것도 그리지 않고 기본 사용자로 들어간다. 들어갈 때마다 서버가
 * 그 시나리오를 처음 상태로 되돌린다 (`app/api/auth/dev-login/route.ts`).
 */
export function DevScenarioSelect({
  value,
  onChange,
  disabled = false,
}: {
  value: string;
  onChange: (name: string) => void;
  disabled?: boolean;
}) {
  const [options, setOptions] = useState<DevScenarioOption[]>([]);

  useEffect(() => {
    let cancelled = false;
    void apiFetch("/api/auth/dev-login")
      .then((res) => (res.ok ? res.json() : null))
      .then((body: { scenarios?: DevScenarioOption[] } | null) => {
        if (!cancelled && Array.isArray(body?.scenarios)) setOptions(body.scenarios);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  if (options.length === 0) return null;
  const selected = options.find((o) => o.name === value);
  return (
    <div className="flex flex-col gap-x1">
      <label className="t3-medium text-fg-neutral-muted flex flex-col gap-x1">
        시나리오
        <select
          className="t4-regular rounded-r2 border border-stroke-neutral-muted bg-bg-layer-default px-x3 py-x2 text-fg-neutral"
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
        >
          {options.map((o) => (
            <option key={o.name} value={o.name}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
      {selected?.description && (
        <p className="t2-regular text-fg-neutral-subtle break-keep">{selected.description}</p>
      )}
    </div>
  );
}
