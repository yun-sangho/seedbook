/**
 * 백업을 내보낸 계정의 표시. 같은 계정인지 비교하는 데만 쓴다 — 파일에 개인 정보나 사용자 id 를
 * 남기지 않도록 단방향 해시다.
 */
export async function backupAccountTag(userId: string): Promise<string> {
  const input = new TextEncoder().encode(`seedbook-backup-account:${userId}`);
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", input));
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}
