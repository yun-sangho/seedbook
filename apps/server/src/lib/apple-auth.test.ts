import { createPublicKey, generateKeyPairSync, verify } from "node:crypto";
import { apple } from "better-auth/social-providers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  APPLE_CLIENT_SECRET_TTL_SECONDS,
  appleClientSecretSource,
  createAppleClientSecret,
  DEV_APP_BUNDLE_ID,
  readAppleConfig,
  withAppleClientSecret,
} from "./apple-auth";
import { appleProviderOptions } from "./auth-privacy";

function base64UrlDecodeJson(part: string) {
  return JSON.parse(Buffer.from(part, "base64url").toString("utf8"));
}

function newP8Key() {
  const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  const pem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
  return { pem, publicKey };
}

const COMPLETE_ENV = {
  APPLE_CLIENT_ID: "ing.boogie.seedbook.web",
  APPLE_TEAM_ID: "TEAM123456",
  APPLE_KEY_ID: "KEY1234567",
  APPLE_PRIVATE_KEY_BASE64: Buffer.from(
    "-----BEGIN PRIVATE KEY-----\nabc\n-----END PRIVATE KEY-----\n"
  ).toString("base64"),
};

describe("readAppleConfig", () => {
  it("returns null when Apple credentials are not configured", () => {
    expect(readAppleConfig({})).toBeNull();
  });

  it("returns null when any one credential is missing", () => {
    const { APPLE_KEY_ID: _omitted, ...partial } = COMPLETE_ENV;
    expect(readAppleConfig(partial)).toBeNull();
  });

  it("treats whitespace-only values as missing", () => {
    expect(readAppleConfig({ ...COMPLETE_ENV, APPLE_TEAM_ID: "  " })).toBeNull();
  });

  it("decodes the base64 private key into PEM text", () => {
    const config = readAppleConfig(COMPLETE_ENV);
    expect(config?.privateKey).toContain("-----BEGIN PRIVATE KEY-----");
  });

  it("passes the iOS bundle id through when set", () => {
    const config = readAppleConfig({ ...COMPLETE_ENV, APPLE_APP_BUNDLE_ID: "ing.boogie.seedbook" });
    expect(config?.appBundleIdentifiers).toEqual(["ing.boogie.seedbook"]);
  });

  it("has no app bundle ids when none is set outside development", () => {
    const config = readAppleConfig({ ...COMPLETE_ENV, NODE_ENV: "production" });
    expect(config?.appBundleIdentifiers).toEqual([]);
  });

  it("accepts a comma-separated list of bundle ids", () => {
    const config = readAppleConfig({
      ...COMPLETE_ENV,
      APPLE_APP_BUNDLE_ID: "ing.boogie.seedbook, ing.boogie.other ,",
    });
    expect(config?.appBundleIdentifiers).toEqual(["ing.boogie.seedbook", "ing.boogie.other"]);
  });

  it("keeps production audiences to the configured bundle ids (no dev app)", () => {
    const config = readAppleConfig({
      ...COMPLETE_ENV,
      NODE_ENV: "production",
      APPLE_APP_BUNDLE_ID: "ing.boogie.seedbook",
    });
    expect(config?.appBundleIdentifiers).not.toContain(DEV_APP_BUNDLE_ID);
  });

  it("adds the Seedbook Dev bundle id on the development server", () => {
    const config = readAppleConfig({
      ...COMPLETE_ENV,
      NODE_ENV: "development",
      APPLE_APP_BUNDLE_ID: "ing.boogie.seedbook",
    });
    expect(config?.appBundleIdentifiers).toEqual(["ing.boogie.seedbook", DEV_APP_BUNDLE_ID]);
  });

  it("does not list the dev bundle id twice", () => {
    const config = readAppleConfig({
      ...COMPLETE_ENV,
      NODE_ENV: "development",
      APPLE_APP_BUNDLE_ID: DEV_APP_BUNDLE_ID,
    });
    expect(config?.appBundleIdentifiers).toEqual([DEV_APP_BUNDLE_ID]);
  });
});

describe("createAppleClientSecret", () => {
  const { pem, publicKey } = newP8Key();
  const now = new Date("2026-11-15T00:00:00Z");
  const secret = createAppleClientSecret(
    {
      clientId: "ing.boogie.seedbook.web",
      teamId: "TEAM123456",
      keyId: "KEY1234567",
      privateKey: pem,
    },
    now
  );
  const [header = "", payload = "", signature = ""] = secret.split(".");

  it("uses ES256 with the Apple key id in the header", () => {
    expect(base64UrlDecodeJson(header)).toEqual({ alg: "ES256", kid: "KEY1234567" });
  });

  it("claims the team as issuer and the Services ID as subject for Apple's audience", () => {
    expect(base64UrlDecodeJson(payload)).toMatchObject({
      iss: "TEAM123456",
      sub: "ing.boogie.seedbook.web",
      aud: "https://appleid.apple.com",
      iat: now.getTime() / 1000,
    });
  });

  it("expires within Apple's six-month limit", () => {
    const { iat, exp } = base64UrlDecodeJson(payload);
    expect(exp - iat).toBe(APPLE_CLIENT_SECRET_TTL_SECONDS);
    expect(APPLE_CLIENT_SECRET_TTL_SECONDS).toBeLessThanOrEqual(15_777_000);
  });

  it("is signed by the given private key (raw r||s signature)", () => {
    const valid = verify(
      "sha256",
      Buffer.from(`${header}.${payload}`),
      {
        key: createPublicKey(publicKey.export({ type: "spki", format: "pem" })),
        dsaEncoding: "ieee-p1363",
      },
      Buffer.from(signature, "base64url")
    );
    expect(valid).toBe(true);
  });
});

describe("Apple client secret refresh (long-running server)", () => {
  const DAY_MS = 24 * 60 * 60 * 1000;
  const start = new Date("2026-12-01T00:00:00Z");
  const { pem } = newP8Key();
  const credentials = {
    clientId: "ing.boogie.seedbook.web",
    teamId: "TEAM123456",
    keyId: "KEY1234567",
    privateKey: pem,
  };

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(start);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  function expiresAt(secret: string): number {
    return base64UrlDecodeJson(secret.split(".")[1] ?? "").exp * 1000;
  }

  it("reuses the same secret while it has plenty of time left", () => {
    const clientSecret = appleClientSecretSource(credentials);
    const first = clientSecret();
    vi.setSystemTime(new Date(start.getTime() + 100 * DAY_MS));
    expect(clientSecret()).toBe(first);
  });

  it("makes a new secret once fewer than 30 days remain", () => {
    const clientSecret = appleClientSecretSource(credentials);
    const first = clientSecret();
    vi.setSystemTime(new Date(start.getTime() + 151 * DAY_MS));
    const renewed = clientSecret();
    expect(renewed).not.toBe(first);
    expect(expiresAt(renewed) - Date.now()).toBe(APPLE_CLIENT_SECRET_TTL_SECONDS * 1000);
  });

  it("still sends an unexpired secret to Apple's token endpoint 181 days after start", async () => {
    const provider = apple(
      withAppleClientSecret(
        appleProviderOptions({ clientId: credentials.clientId, audience: [credentials.clientId] }),
        appleClientSecretSource(credentials)
      )
    );
    vi.setSystemTime(new Date(start.getTime() + 181 * DAY_MS));

    let sentSecret: string | null = null;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: unknown, init?: RequestInit) => {
        sentSecret = new URLSearchParams(String(init?.body)).get("client_secret");
        return Response.json({ access_token: "a", id_token: "b", token_type: "bearer" });
      })
    );
    await provider.validateAuthorizationCode({
      code: "code",
      redirectURI: "https://seedbook.boogie.ing/api/auth/callback/apple",
    });

    expect(sentSecret).not.toBeNull();
    expect(expiresAt(sentSecret ?? "")).toBeGreaterThan(Date.now());
  });
});
