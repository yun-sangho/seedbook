import { useSyncExternalStore } from "react";
import {
  type CopyTexts,
  getCopyLocale,
  getCopyVersion,
  setLiveCopy,
  subscribeCopy,
} from "@seedbook/domain/copy";
import { apiFetch } from "./api-client";
import { getDeviceStorage } from "./device-storage";

/**
 * 지금 문구 (서버 `GET /api/copy`, 원본은 레포 카탈로그 — 나중에 DB). 앱이 시작할 때와 다시 앞으로 올 때 받아
 * `setLiveCopy` 하고, 이 기기에 저장해 다음 시작 때 서버에 닿기 전에도 쓴다. 받은 문구는 런타임이 검사해 맞지 않는
 * 키는 버리고 사본(번들)을 쓴다 (`@seedbook/domain/copy-runtime`). 계정과 상관없는 기기 값이다.
 */

export const LIVE_COPY_STORAGE_PREFIX = "seedbook.copy.";

interface StoredCopy {
  locale: string;
  version: string;
  texts: CopyTexts;
}

function parseCopy(value: unknown): StoredCopy | null {
  if (!value || typeof value !== "object") return null;
  const { locale, version, texts } = value as Record<string, unknown>;
  if (typeof locale !== "string" || typeof version !== "string") return null;
  if (!texts || typeof texts !== "object" || Array.isArray(texts)) return null;
  const entries = Object.entries(texts as Record<string, unknown>);
  if (!entries.every(([, text]) => typeof text === "string")) return null;
  return { locale, version, texts: Object.fromEntries(entries) as CopyTexts };
}

export type RefreshResult = "updated" | "unchanged" | "failed";

export interface LiveCopyDeps {
  storage: {
    getItem: (key: string) => string | null;
    setItem: (key: string, value: string) => void;
  };
  /** 서버에 묻는다. `version` 은 가진 버전 (없으면 null) — 같으면 서버가 304 로 답한다. */
  fetchCopy: (locale: string, version: string | null) => Promise<Response>;
  locale?: () => string;
}

export function createLiveCopy({ storage, fetchCopy, locale = getCopyLocale }: LiveCopyDeps) {
  /** 언어 → 지금 쓰는 문구의 버전. */
  const versions = new Map<string, string>();
  let inFlight: Promise<RefreshResult> | null = null;

  const apply = (copy: StoredCopy) => {
    setLiveCopy(copy.locale, copy.texts);
    versions.set(copy.locale, copy.version);
  };

  /** 이 기기에 저장해 둔 문구를 쓴다 (시작할 때 한 번). */
  const restore = () => {
    const raw = storage.getItem(`${LIVE_COPY_STORAGE_PREFIX}${locale()}`);
    if (raw === null) return;
    try {
      const copy = parseCopy(JSON.parse(raw));
      if (copy) apply(copy);
    } catch {
      // 깨진 저장 값은 쓰지 않는다 — 다음 받기가 덮어쓴다.
    }
  };

  const fetchAndApply = async (): Promise<RefreshResult> => {
    const wanted = locale();
    try {
      const response = await fetchCopy(wanted, versions.get(wanted) ?? null);
      if (response.status === 304) return "unchanged";
      if (!response.ok) return "failed";
      const copy = parseCopy(await response.json());
      if (!copy || copy.locale !== wanted) return "failed";
      apply(copy);
      storage.setItem(`${LIVE_COPY_STORAGE_PREFIX}${wanted}`, JSON.stringify(copy));
      return "updated";
    } catch (error) {
      console.warn("[live-copy] 문구를 받지 못했다", error);
      return "failed";
    }
  };

  /** 서버에서 지금 문구를 받는다. 받는 중이면 그 결과를 같이 기다린다. */
  const refresh = (): Promise<RefreshResult> => {
    inFlight ??= fetchAndApply().finally(() => {
      inFlight = null;
    });
    return inFlight;
  };

  return { restore, refresh };
}

let appLiveCopy: ReturnType<typeof createLiveCopy> | null = null;

/** 앱의 지금 문구 (`components/live-copy-runner.tsx` 가 쓴다). */
export function getLiveCopy() {
  appLiveCopy ??= createLiveCopy({
    storage: getDeviceStorage(),
    fetchCopy: (locale, version) => {
      const query = new URLSearchParams({ locale });
      if (version) query.set("version", version);
      return apiFetch(`/api/copy?${query}`, { cache: "no-store" });
    },
  });
  return appLiveCopy;
}

/**
 * 문구가 바뀌면 이 컴포넌트를 다시 그린다. `m.<키>()` 를 그리는 컴포넌트는 이 훅을 부른다 — 서버 문구를 받거나
 * 언어가 바뀌면 화면 문구가 따라 바뀐다 (`live-copy-hook.test.ts` 가 확인).
 */
export function useCopyVersion(): number {
  return useSyncExternalStore(subscribeCopy, getCopyVersion, getCopyVersion);
}
