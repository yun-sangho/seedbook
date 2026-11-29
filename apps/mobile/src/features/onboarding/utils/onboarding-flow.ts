/**
 * 첫 가입 흐름 (약관 동의 뒤): 닉네임 → 저장 방식 → 빈 홈. 포트폴리오는 홈에서 만든다 — 처음 온 사용자가
 * 서비스를 모르는 채로 화분·종목·목표를 한꺼번에 정하지 않게 했다 (사용자 결정 2026-11-29). 생체 인증
 * 사용 여부는 홈에 처음 들어왔을 때 묻는다 (`BiometricLoginOffer`, 네이티브 앱). 화면은
 * `components/onboarding-flow.tsx`, 여기는 단계 계산만 둔다.
 */
export type OnboardingStep = "nickname" | "storage";

/** 흐름을 시작할 단계. 닉네임을 이미 정했으면(앱을 껐다 켰으면) 저장 방식부터. */
export function initialOnboardingStep({ needsProfile }: { needsProfile: boolean }): OnboardingStep {
  return needsProfile ? "nickname" : "storage";
}

/**
 * 이전 앱의 첫 가입 흐름(포트폴리오를 먼저 만들던 때)이 남긴 진행 기록 (계정별 기기 저장소). 지금 흐름은
 * 남기지 않고, 남아 있으면 지운다.
 */
export const ONBOARDING_PROGRESS_KEY = "seedbook.onboarding";
