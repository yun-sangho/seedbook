import { accountFetch, accountStorage } from "./account-storage";
import { STORAGE_MODE_KEY, setStorageMode } from "./storage-mode";
import { getRecordLayer } from "./sync/record-sync";

/** 처음 여는 기기에서 서버의 저장 방식을 기다리는 최대 시간 — 넘으면 기기 기록(local)으로 연다. */
export const FIRST_OPEN_MODE_WAIT_MS = 3_000;

let resolving: Promise<void> | null = null;

/**
 * 이 기기가 이 계정을 처음 열 때(저장 방식이 기기에 없고 자산 기록도 없음) 서버의 저장 방식을 먼저 확인한다.
 * cloud 계정이면 기기 모드를 cloud 로 적어, store 가 기본값 local 의 빈 상태로 그려지지 않고
 * 첫 동기화(`initialCloudSync`)를 받은 뒤 채워지게 한다. store 가 모드를 처음 읽기 전에 부른다
 * (`hybrid-storage.ts`).
 *
 * 기기에 기록이 있으면 묻지 않는다 — 그 기록과 서버를 합치는 것은 `StorageModeSync` 의 몫이다.
 * 확인하지 못하면(오프라인·시간 초과·오류) 기다리지 않고 지금처럼 local 로 연다. 페이지마다 한 번만 한다.
 */
export function resolveFirstOpenStorageMode(): Promise<void> {
  resolving ??= resolve().catch((error: unknown) => {
    console.warn("[storage-mode] 처음 여는 기기의 저장 방식을 확인하지 못했다", error);
  });
  return resolving;
}

async function resolve(): Promise<void> {
  if (accountStorage.getItem(STORAGE_MODE_KEY) !== null) return;
  if (await getRecordLayer().hasStoredAnyStore()) return;
  if ((await fetchServerMode()) === "cloud") setStorageMode("cloud");
}

async function fetchServerMode(): Promise<"cloud" | "local" | null> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => {
      controller.abort();
      resolve(null);
    }, FIRST_OPEN_MODE_WAIT_MS);
  });
  const request = (async () => {
    const res = await accountFetch("/api/me/storage-mode", {
      cache: "no-store",
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { storageMode?: unknown };
    return body.storageMode === "cloud" ? "cloud" : "local";
  })();
  try {
    return await Promise.race([request, timeout]);
  } finally {
    clearTimeout(timer);
  }
}
