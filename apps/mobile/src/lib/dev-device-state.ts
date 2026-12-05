import type { PortfolioItem } from "@mobile/features/portfolio/types/types";
import { getDeviceStorage } from "@mobile/lib/device-storage";

/**
 * dev 시나리오의 기기 상태 (개발용 빠른 로그인 — `lib/dev-login.ts`, 서버 `dev-login` 응답의 `device`). 동기화하지
 * 않는 값이라 서버 시드로는 이 기기에 오지 않는다 — 로그인 응답을 받아 두었다가 새 계정의 포트폴리오가 오면 쓴다.
 * dev 빌드만 쓴다 (개발용 FAB 이 적용한다).
 */
export interface DevDeviceState {
  /** 포트폴리오 id → 비중 이탈을 처음 본 시각 (식물 시듦, ISO). */
  driftSince: Record<string, string>;
}

const PENDING_KEY = "seedbook.dev.pendingDeviceState";

export function savePendingDevDeviceState(state: DevDeviceState): void {
  if (Object.keys(state.driftSince).length === 0) return;
  getDeviceStorage().setItem(PENDING_KEY, JSON.stringify(state));
}

export function readPendingDevDeviceState(): DevDeviceState | null {
  const raw = getDeviceStorage().getItem(PENDING_KEY);
  if (raw === null) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<DevDeviceState>;
    return parsed.driftSince ? { driftSince: parsed.driftSince } : null;
  } catch {
    return null;
  }
}

export function clearPendingDevDeviceState(): void {
  getDeviceStorage().removeItem(PENDING_KEY);
}

/**
 * 시나리오가 정한 이탈 시작 시각을 그 포트폴리오에 쓴다. 정한 포트폴리오가 하나도 아직 없으면(계정 데이터가 오기
 * 전) null — 기다렸다 다시 부른다.
 */
export function withDevDriftSince(
  portfolios: readonly PortfolioItem[],
  driftSince: Record<string, string>
): PortfolioItem[] | null {
  if (!portfolios.some((p) => p.id in driftSince)) return null;
  return portfolios.map((p) => {
    const since = driftSince[p.id];
    return since === undefined ? p : { ...p, driftSince: since };
  });
}
