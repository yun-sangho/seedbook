import type { ServerHandle } from "@server/server";
import { migrationsFolder } from "./migrations-folder";
import { startProduction } from "./production";

const ENV = { DATABASE_URL: "postgres://db/seedbook", PORT: "4100" };
const handle: ServerHandle = { port: 4100, close: async () => {} };

describe("startProduction", () => {
  it("applies migrations before it starts listening", async () => {
    const order: string[] = [];
    await startProduction({
      serverRoot: "/app/apps/server",
      env: ENV,
      log: () => {},
      migrate: async (options) => {
        order.push(`migrate ${options.url} ${options.migrationsFolder}`);
      },
      start: async (options) => {
        order.push(`listen ${options.port}`);
        return handle;
      },
    });
    expect(order).toEqual([
      "migrate postgres://db/seedbook /app/packages/database/migrations",
      "listen 4100",
    ]);
  });

  it("does not listen when the migration fails", async () => {
    let listened = false;
    const starting = startProduction({
      serverRoot: "/app/apps/server",
      env: ENV,
      log: () => {},
      migrate: async () => {
        throw new Error("relation already exists");
      },
      start: async () => {
        listened = true;
        return handle;
      },
    });
    await expect(starting).rejects.toThrow("relation already exists");
    expect(listened).toBe(false);
  });

  it("prefers the direct connection for migrations", async () => {
    let url = "";
    await startProduction({
      serverRoot: "/app/apps/server",
      env: { ...ENV, DIRECT_URL: "postgres://direct/seedbook" },
      log: () => {},
      migrate: async (options) => {
        url = options.url;
      },
      start: async () => handle,
    });
    expect(url).toBe("postgres://direct/seedbook");
  });
});

describe("migrationsFolder", () => {
  it("is the repo's drizzle migrations folder (same place in the image)", () => {
    const serverRoot = new URL("..", import.meta.url).pathname;
    expect(migrationsFolder(serverRoot)).toMatch(/packages\/database\/migrations$/);
  });
});
