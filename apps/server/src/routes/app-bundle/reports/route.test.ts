import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from "vitest";
import { POST } from "./route";

const INSTALL_ID = "device-0001";
const IP = "203.0.113.7";

const post = (body: unknown) =>
  POST(
    new Request("http://localhost/api/app-bundle/reports", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": IP,
        authorization: "Bearer session-token",
      },
      body: JSON.stringify(body),
    })
  );

const report = { bundleId: "abc123-1", installId: INSTALL_ID, outcome: "rolled_back" };

describe("POST /api/app-bundle/reports", () => {
  let log: MockInstance<typeof console.info>;
  beforeEach(() => {
    log = vi.spyOn(console, "info").mockImplementation(() => {});
  });
  afterEach(() => {
    log.mockRestore();
  });

  it("answers like before so old apps keep working", async () => {
    const response = await post(report);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ result: "recorded" });
  });

  it("logs one line with the bundle id and outcome", async () => {
    await post(report);

    expect(log).toHaveBeenCalledTimes(1);
    expect(log.mock.calls[0]?.join(" ")).toBe("[app-bundle] report abc123-1 rolled_back");
  });

  it("does not log the install id, the network or the session", async () => {
    await post(report);

    const line = log.mock.calls.flat().join(" ");
    expect(line).not.toContain(INSTALL_ID);
    expect(line).not.toContain(IP);
    expect(line).not.toContain("session-token");
  });

  it.each([
    ["not an object", "nope"],
    ["a bad bundle id", { ...report, bundleId: "Bad Id" }],
    ["a missing install id", { ...report, installId: undefined }],
    ["a malformed install id", { ...report, installId: "x" }],
    ["an unknown outcome", { ...report, outcome: "exploded" }],
  ])("rejects %s without logging", async (_, body) => {
    const response = await post(body);

    expect(response.status).toBe(400);
    expect(log).not.toHaveBeenCalled();
  });
});
