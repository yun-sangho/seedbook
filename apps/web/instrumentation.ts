/**
 * 서버 프로세스가 뜰 때 한 번 (Next instrumentation). 서버 스케줄러(apps/server `scheduler/`)를 `SCHEDULER=on` 일 때만
 * 켠다 — 기본은 꺼짐이고 꺼졌다는 로그만 남긴다. 운영은 아직 stock-crawler 컨테이너가 같은 작업을 돌린다.
 */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const [{ db }, { startSchedulerFromEnv }] = await Promise.all([
    import("@seedbook/database"),
    import("@server/scheduler/scheduler"),
  ]);
  startSchedulerFromEnv(db);
}
