import { ProgressCircle } from "@mobile/seed-design/ui/progress-circle";

/**
 * 앱을 여는 동안(로그인 확인 → 약관 → 가입 단계 → 기기 저장·첫 동기화) 게이트들이 보여 주는 로딩 화면.
 * 게이트가 차례로 바뀌어도 이어져 보이도록 모두 이것 하나를 쓴다. 네이티브 앱에서는 이 화면 위에 스플래시가
 * 떠 있다가(첫 화면이 그려질 때 닫힘, `lib/native/splash.ts`) 스플래시가 스스로 닫히면 이 화면이 이어받는다.
 */
export function AppLoading({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="w-screen h-screen flex items-center justify-center"
    >
      <ProgressCircle size="24" aria-hidden />
      <span className="sr-only">{label}</span>
    </div>
  );
}
