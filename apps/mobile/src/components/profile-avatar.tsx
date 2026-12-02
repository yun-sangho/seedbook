import { CoinAvatar } from "@mobile/components/coin-avatar";
import { coinOf } from "@mobile/lib/seed-identity/coin-avatar";
import type { SeedAvatarVariant } from "@seedbook/domain/seed-identity/seed-avatar";
import { UserRound } from "lucide-react";

/**
 * 프로필 사진: 저장한 아바타 키에서 정한 동전 (`lib/seed-identity/coin-avatar.ts`). 가입 단계 전이라
 * 아바타가 없으면 기본 아이콘. 포트폴리오 식물은 프로필로 쓰지 않는다.
 */
export function ProfileAvatarImage({
  seed,
  size,
}: {
  seed: SeedAvatarVariant | null;
  size: number;
}) {
  if (seed) return <CoinAvatar coin={coinOf(seed)} size={size} className="shrink-0" />;
  return (
    <span
      className="bg-bg-neutral-weak text-fg-neutral-muted flex shrink-0 items-center justify-center overflow-hidden rounded-full"
      style={{ width: size, height: size }}
      aria-hidden
    >
      <UserRound size={Math.round(size * 0.6)} strokeWidth={1.75} />
    </span>
  );
}
