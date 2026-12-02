import { beforeEach, describe, expect, it, vi } from "vitest";

const store = vi.hoisted(() => ({
  bundles: new Map<string, { checksum: string; data: Buffer }>(),
}));
vi.mock("@seedbook/database", () => ({ db: {} }));
vi.mock("@server/app-bundles/app-bundles", () => ({
  bundleFileChecksum: async (_db: unknown, id: string) => store.bundles.get(id)?.checksum ?? null,
  readBundleFile: async (_db: unknown, id: string) => store.bundles.get(id)?.data ?? null,
}));

const { GET } = await import("./route");

const ID = "1.2.0-abc123";
const CHECKSUM = "a".repeat(64);
const get = (id: string, headers: Record<string, string> = {}) =>
  GET(new Request(`http://localhost/api/app-bundle/files/${id}`, { headers }), {
    params: Promise.resolve({ id }),
  });

describe("GET /api/app-bundle/files/:id", () => {
  beforeEach(() => {
    store.bundles.clear();
    store.bundles.set(ID, { checksum: CHECKSUM, data: Buffer.from("zip") });
  });

  it("caches the zip for long, since an id's content never changes", async () => {
    const response = await get(ID);

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
    expect(response.headers.get("etag")).toBe(`"${CHECKSUM}"`);
    expect(await response.text()).toBe("zip");
  });

  it("answers 304 without a body when the ETag matches", async () => {
    const response = await get(ID, { "if-none-match": `W/"other", "${CHECKSUM}"` });

    expect(response.status).toBe(304);
    expect(response.headers.get("etag")).toBe(`"${CHECKSUM}"`);
    expect(await response.text()).toBe("");
  });

  it("sends the zip when the ETag differs", async () => {
    const response = await get(ID, { "if-none-match": `"${"b".repeat(64)}"` });

    expect(response.status).toBe(200);
  });

  it("answers 404 for a missing or halted bundle, even with a matching ETag", async () => {
    store.bundles.clear();
    const response = await get(ID, { "if-none-match": `"${CHECKSUM}"` });

    expect(response.status).toBe(404);
  });
});
