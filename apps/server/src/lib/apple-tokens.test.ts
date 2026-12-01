import { generateKeyPairSync } from "node:crypto";
import { LEGAL_DOCUMENT_VERSIONS } from "@seedbook/domain/legal";
import { describe, expect, it, vi } from "vitest";
import type { AppleConfig } from "./apple-auth";
import {
  APPLE_REVOKE_URL,
  APPLE_TOKEN_STORAGE_FROM,
  APPLE_TOKEN_URL,
  canStoreAppleTokens,
  createAppleTokenClient,
} from "./apple-tokens";

const APP = "ing.boogie.seedbook";

const config: AppleConfig = {
  clientId: "ing.boogie.seedbook.web",
  teamId: "TEAM123456",
  keyId: "KEY1234567",
  privateKey: generateKeyPairSync("ec", { namedCurve: "P-256" })
    .privateKey.export({ type: "pkcs8", format: "pem" })
    .toString(),
  appBundleIdentifiers: [APP],
};

/** Apple 이 token 응답에 담는 id token (서명은 읽지 않는다). */
function idToken(payload: Record<string, unknown>) {
  const part = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${part({ alg: "RS256" })}.${part(payload)}.sig`;
}

function formOf(fetchImpl: ReturnType<typeof vi.fn>) {
  const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
  return { url, form: init.body as URLSearchParams };
}

describe("createAppleTokenClient.exchangeCode", () => {
  it("trades the code for a refresh token with the app's own client id and secret", async () => {
    const fetchImpl = vi.fn(async () =>
      Response.json({
        refresh_token: "r.token",
        id_token: idToken({ sub: "001234.abc", aud: APP }),
      })
    );
    const client = createAppleTokenClient(config, fetchImpl);

    expect(await client.exchangeCode("c0de", APP)).toEqual({
      refreshToken: "r.token",
      sub: "001234.abc",
    });
    const { url, form } = formOf(fetchImpl);
    expect(url).toBe(APPLE_TOKEN_URL);
    expect(form.get("client_id")).toBe(APP);
    expect(form.get("code")).toBe("c0de");
    expect(form.get("grant_type")).toBe("authorization_code");
    // client secret 의 sub 은 client_id(번들 ID) 여야 한다.
    const secret = form.get("client_secret") ?? "";
    const payload = JSON.parse(Buffer.from(secret.split(".")[1] ?? "", "base64url").toString());
    expect(payload.sub).toBe(APP);
  });

  it("refuses a client id that is not one of the app bundles, without calling Apple", async () => {
    const fetchImpl = vi.fn();
    const client = createAppleTokenClient(config, fetchImpl);

    expect(await client.exchangeCode("c0de", "com.example.other")).toBeNull();
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("returns null when Apple rejects the code (expired or used)", async () => {
    const fetchImpl = vi.fn(async () => Response.json({ error: "invalid_grant" }, { status: 400 }));
    const client = createAppleTokenClient(config, fetchImpl);

    expect(await client.exchangeCode("c0de", APP)).toBeNull();
  });

  it("returns null when the id token was issued to another client", async () => {
    const fetchImpl = vi.fn(async () =>
      Response.json({ refresh_token: "r", id_token: idToken({ sub: "x", aud: "other" }) })
    );
    const client = createAppleTokenClient(config, fetchImpl);

    expect(await client.exchangeCode("c0de", APP)).toBeNull();
  });
});

describe("createAppleTokenClient.revoke", () => {
  it("asks Apple to revoke the refresh token", async () => {
    const fetchImpl = vi.fn(async () => new Response(null, { status: 200 }));
    const client = createAppleTokenClient(config, fetchImpl);

    expect(await client.revoke("r.token", APP)).toBe(true);
    const { url, form } = formOf(fetchImpl);
    expect(url).toBe(APPLE_REVOKE_URL);
    expect(form.get("token")).toBe("r.token");
    expect(form.get("token_type_hint")).toBe("refresh_token");
    expect(form.get("client_id")).toBe(APP);
  });

  it("reports a refused revoke", async () => {
    const fetchImpl = vi.fn(async () =>
      Response.json({ error: "invalid_client" }, { status: 400 })
    );
    const client = createAppleTokenClient(config, fetchImpl);

    expect(await client.revoke("r.token", APP)).toBe(false);
  });
});

describe("canStoreAppleTokens", () => {
  it("waits for the privacy policy version that discloses the token (KST date)", () => {
    expect(canStoreAppleTokens(new Date("2026-12-08T14:59:59.000Z"))).toBe(false);
    expect(canStoreAppleTokens(new Date("2026-12-08T15:00:00.000Z"))).toBe(true);
  });

  it("matches a privacy policy version that mentions the Apple refresh token", () => {
    const version = LEGAL_DOCUMENT_VERSIONS.find(
      (v) => v.document === "privacy" && v.effectiveDate === APPLE_TOKEN_STORAGE_FROM
    );

    expect(version?.body).toContain("Apple 이 발급한 갱신 토큰");
  });
});
