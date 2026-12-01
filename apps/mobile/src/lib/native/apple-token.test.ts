import { describe, expect, it, vi } from "vitest";
import { saveAppleAuthorization } from "./apple-token";

vi.mock("@mobile/lib/api-client", () => ({ apiFetch: vi.fn() }));

const signedIn = {
  status: "ok" as const,
  idToken: { token: "id.token.sig", nonce: "n" },
  appleAuthorization: { code: "c0de", bundleId: "ing.boogie.seedbook" },
};

describe("saveAppleAuthorization", () => {
  it("posts the authorization code and the app it was issued to", async () => {
    const fetchImpl = vi.fn(async () => new Response(null, { status: 204 }));

    expect(await saveAppleAuthorization(signedIn, fetchImpl)).toBe(true);

    expect(fetchImpl).toHaveBeenCalledWith("/api/me/apple-token", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ authorizationCode: "c0de", bundleId: "ing.boogie.seedbook" }),
    });
  });

  it("sends nothing when the sign-in carried no Apple code (Kakao, older app)", async () => {
    const fetchImpl = vi.fn();

    expect(await saveAppleAuthorization({ ...signedIn, appleAuthorization: null }, fetchImpl)).toBe(
      false
    );
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("does not throw when the server is unreachable — the sign-in already succeeded", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new TypeError("offline");
    });

    expect(await saveAppleAuthorization(signedIn, fetchImpl)).toBe(false);
  });
});
