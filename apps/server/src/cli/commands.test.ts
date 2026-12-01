import type { Database } from "@seedbook/database";

/**
 * `runOnce` 는 받은 작업을 그대로 돌리고 어느 시간대로 불렀는지 기록하는 것으로 바꾼다 (잠금·기록은
 * `job-run.db.test.ts`).
 */
const mocks = vi.hoisted(() => ({
  calls: [] as Array<{ job: string; slot: string }>,
  outcome: "done" as string,
}));

vi.mock("@server/scheduler/job-run", () => ({
  runOnce: async (_db: unknown, slot: { job: string; slot: string }, run: () => Promise<void>) => {
    mocks.calls.push(slot);
    await run();
    return mocks.outcome;
  },
}));

const { runCli } = await import("./commands");

// 2026-12-01 (화) 17:00 KST.
const NOW = new Date("2026-12-01T08:00:00.000Z");

function setup(env: Record<string, string | undefined> = {}) {
  const lines: string[] = [];
  const ran: string[] = [];
  const migrated: Array<{ url: string; migrationsFolder: string }> = [];
  const deps = {
    db: {} as Database,
    env: { DATABASE_URL: "postgres://pool/seedbook", ...env },
    now: () => NOW,
    migrationsFolder: "/app/packages/database/migrations",
    out: (line: string) => void lines.push(line),
    jobs: [
      { name: "stock-list", at: "06:00", run: async () => void ran.push("stock-list") },
      { name: "daily-close", at: "16:30", run: async () => void ran.push("daily-close") },
    ],
    migrate: async (options: { url: string; migrationsFolder: string }) => {
      migrated.push({ url: options.url, migrationsFolder: options.migrationsFolder });
    },
  };
  return { deps, lines, ran, migrated };
}

beforeEach(() => {
  mocks.calls.length = 0;
  mocks.outcome = "done";
});

describe("runCli job", () => {
  it("runs the job under today's slot at its time", async () => {
    const { deps, ran } = setup();
    expect(await runCli(["job", "daily-close"], deps)).toBe(0);
    expect(mocks.calls).toEqual([{ job: "daily-close", slot: "2026-12-01 16:30" }]);
    expect(ran).toEqual(["daily-close"]);
  });

  it("runs another slot when asked", async () => {
    const { deps } = setup();
    await runCli(["job", "stock-list", "--slot", "2026-11-30 06:00"], deps);
    expect(mocks.calls).toEqual([{ job: "stock-list", slot: "2026-11-30 06:00" }]);
  });

  it("exits 1 when the job failed", async () => {
    mocks.outcome = "failed";
    const { deps } = setup();
    expect(await runCli(["job", "daily-close"], deps)).toBe(1);
  });

  it("exits 0 and says so when the slot is already done", async () => {
    mocks.outcome = "already-done";
    const { deps, lines } = setup();
    expect(await runCli(["job", "daily-close"], deps)).toBe(0);
    expect(lines[0]).toBe("job daily-close 2026-12-01 16:30: already-done");
  });

  it("rejects an unknown job without running anything", async () => {
    const { deps } = setup();
    expect(await runCli(["job", "crawl"], deps)).toBe(2);
    expect(mocks.calls).toEqual([]);
  });

  it("rejects a malformed slot", async () => {
    const { deps } = setup();
    expect(await runCli(["job", "daily-close", "--slot", "2026-12-01"], deps)).toBe(2);
    expect(mocks.calls).toEqual([]);
  });
});

describe("runCli", () => {
  it("prints usage for an unknown command", async () => {
    const { deps, lines } = setup();
    expect(await runCli(["crawl:all"], deps)).toBe(2);
    expect(lines[0]).toContain("unknown command: crawl:all");
  });

  it("prints usage without a command", async () => {
    const { deps } = setup();
    expect(await runCli([], deps)).toBe(2);
  });

  it("rejects a malformed date before touching the DB", async () => {
    const { deps } = setup();
    expect(await runCli(["snapshot:accounts", "2026/12/01"], deps)).toBe(2);
  });

  it("migrates with the direct connection when there is one", async () => {
    const { deps, migrated } = setup({ DIRECT_URL: "postgres://direct/seedbook" });
    expect(await runCli(["migrate"], deps)).toBe(0);
    expect(migrated).toEqual([
      { url: "postgres://direct/seedbook", migrationsFolder: "/app/packages/database/migrations" },
    ]);
  });
});
