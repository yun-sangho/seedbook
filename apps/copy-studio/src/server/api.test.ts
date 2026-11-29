import { describe, expect, it, vi } from "vitest";
import { handleStudioApi, type StudioBackend } from "./api";

function backend(overrides: Partial<StudioBackend> = {}): StudioBackend {
  return {
    list: vi.fn(() => []),
    save: vi.fn(() => ({ ok: false as const, problems: ["모르는 키"] })),
    setReviewed: vi.fn(() => ({ ok: false as const, problems: ["모르는 키"] })),
    history: vi.fn(() => []),
    ...overrides,
  };
}

describe("handleStudioApi", () => {
  it("lists entries", () => {
    const studio = backend();

    expect(handleStudioApi(studio, "GET", "/api/entries", null)).toEqual({
      status: 200,
      body: { entries: [] },
    });
  });

  it("saves a text and returns the entry", () => {
    const entry = { key: "common_cancel" };
    const studio = backend({ save: vi.fn(() => ({ ok: true as const, entry }) as never) });

    const result = handleStudioApi(studio, "PUT", "/api/entries/common_cancel", { text: "그만" });

    expect(studio.save).toHaveBeenCalledWith("common_cancel", "그만");
    expect(result).toEqual({ status: 200, body: { entry } });
  });

  it("answers 422 with the problems when the save is rejected", () => {
    expect(handleStudioApi(backend(), "PUT", "/api/entries/x_y_z", { text: "a" })).toEqual({
      status: 422,
      body: { problems: ["모르는 키"] },
    });
  });

  it("answers 400 without a text", () => {
    expect(handleStudioApi(backend(), "PUT", "/api/entries/common_cancel", {}).status).toBe(400);
  });

  it("marks a key reviewed or not", () => {
    const entry = { key: "common_cancel" };
    const studio = backend({ setReviewed: vi.fn(() => ({ ok: true as const, entry }) as never) });

    const result = handleStudioApi(studio, "PUT", "/api/entries/common_cancel/review", {
      approved: true,
    });

    expect(studio.setReviewed).toHaveBeenCalledWith("common_cancel", true);
    expect(result).toEqual({ status: 200, body: { entry } });
  });

  it("answers 400 to a review without approved", () => {
    expect(handleStudioApi(backend(), "PUT", "/api/entries/common_cancel/review", {}).status).toBe(
      400
    );
  });

  it("returns a key's history", () => {
    const studio = backend();

    expect(handleStudioApi(studio, "GET", "/api/entries/common_cancel/history", null)).toEqual({
      status: 200,
      body: { history: [] },
    });
    expect(studio.history).toHaveBeenCalledWith("common_cancel");
  });

  it("answers 404 to other paths and keys that are not key-shaped", () => {
    expect(handleStudioApi(backend(), "GET", "/api/nope", null).status).toBe(404);
    expect(handleStudioApi(backend(), "PUT", "/api/entries/..%2Fx", { text: "a" }).status).toBe(
      404
    );
  });
});
