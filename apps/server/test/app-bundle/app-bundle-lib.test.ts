import { createHash, generateKeyPairSync } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  assertAppPublicKey,
  bundleIdFor,
  bundlePublishVerdict,
  bundleTagVersion,
  parseRolloutPercent,
  publishUrl,
  signBundle,
  verifyBundleSignature,
} from "../../../../scripts/app-bundle-lib.mjs";

function keyPair(modulusLength = 2048) {
  return generateKeyPairSync("rsa", {
    modulusLength,
    publicKeyEncoding: { type: "spki", format: "pem" },
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
  });
}

const app = keyPair();
const zip = Buffer.from("PK zip bytes");

describe("bundleIdFor", () => {
  it("joins the first 12 characters of the commit with the run number", () => {
    expect(bundleIdFor("0123456789abcdef0123", 42)).toBe("0123456789ab-42");
  });

  it("refuses something that is not a commit sha", () => {
    expect(() => bundleIdFor("main", 1)).toThrow();
  });
});

describe("signing a bundle", () => {
  it("gives the SHA-256 of the zip as the checksum", () => {
    expect(signBundle(zip, app.privateKey).checksum).toBe(
      createHash("sha256").update(zip).digest("hex")
    );
  });

  it("makes a signature the app's public key accepts", () => {
    const { signature } = signBundle(zip, app.privateKey);

    expect(verifyBundleSignature(zip, signature, app.publicKey)).toBe(true);
  });

  it("is rejected by the app when signed with another key", () => {
    const { signature } = signBundle(zip, keyPair().privateKey);

    expect(verifyBundleSignature(zip, signature, app.publicKey)).toBe(false);
  });

  it("is rejected by the app when the zip was changed", () => {
    const { signature } = signBundle(zip, app.privateKey);

    expect(verifyBundleSignature(Buffer.from("other"), signature, app.publicKey)).toBe(false);
  });
});

describe("assertAppPublicKey", () => {
  it("accepts a 2048-bit RSA public key", () => {
    expect(() => assertAppPublicKey(app.publicKey)).not.toThrow();
  });

  it("refuses a key size the iOS plugin cannot read", () => {
    expect(() => assertAppPublicKey(keyPair(3072).publicKey)).toThrow(/2048/);
  });

  it("refuses a private key pasted by mistake", () => {
    expect(() => assertAppPublicKey(app.privateKey)).toThrow(/PUBLIC KEY/);
  });
});

describe("publishUrl", () => {
  it("puts the metadata in the query of the operator endpoint", () => {
    const url = new URL(
      publishUrl("https://seedbook.example/", {
        id: "abc-1",
        appVersion: "1.0.0",
        minNative: "1.0.0",
        build: "abc",
        checksum: "c",
        signature: "a+b/=",
      })
    );

    expect(url.pathname).toBe("/api/app-bundle/admin/bundles");
    expect(url.searchParams.get("signature")).toBe("a+b/=");
  });
});

describe("parseRolloutPercent", () => {
  it("reads an integer percentage", () => {
    expect(parseRolloutPercent("20")).toBe(20);
  });

  it("refuses more than 100", () => {
    expect(() => parseRolloutPercent("150")).toThrow();
  });
});

describe("bundleTagVersion", () => {
  it("reads the app version from bundle-v<version>", () => {
    expect(bundleTagVersion("bundle-v1.2.0")).toBe("1.2.0");
  });

  it("reads the app version from bundle-v<version>-<n> (another bundle of the same app version)", () => {
    expect(bundleTagVersion("bundle-v1.2.0-3")).toBe("1.2.0");
  });

  it.each([
    "bundle-1.2.0",
    "bundle-v1.2",
    "bundle-v1.2.0-",
    "bundle-v1.2.0-0",
    "bundle-v1.2.0-02",
    "bundle-v1.2.0-beta",
    "bundle-v01.2.0",
    "mobile-v1.2.0",
  ])("refuses a tag that is not bundle-v<version>[-<n>]: %s", (tag) => {
    expect(bundleTagVersion(tag)).toBeNull();
  });
});

describe("bundlePublishVerdict", () => {
  it("lets a manual publish run on main", () => {
    expect(
      bundlePublishVerdict({
        event: "workflow_dispatch",
        ref: "refs/heads/main",
        appVersion: "1.0.0",
        onMain: null,
      })
    ).toEqual({ ok: true, message: expect.any(String) });
  });

  it("stops a manual publish on another branch", () => {
    const verdict = bundlePublishVerdict({
      event: "workflow_dispatch",
      ref: "refs/heads/feat/x",
      appVersion: "1.0.0",
      onMain: null,
    });
    expect(verdict.ok).toBe(false);
    expect(verdict.message).toContain("refs/heads/feat/x");
  });

  it("lets a tag publish run when the tag matches the app version and the commit is on main", () => {
    expect(
      bundlePublishVerdict({
        event: "push",
        ref: "refs/tags/bundle-v1.0.0-2",
        appVersion: "1.0.0",
        onMain: true,
      }).ok
    ).toBe(true);
  });

  it("stops a tag whose version differs from apps/mobile/package.json", () => {
    const verdict = bundlePublishVerdict({
      event: "push",
      ref: "refs/tags/bundle-v1.1.0",
      appVersion: "1.0.0",
      onMain: true,
    });
    expect(verdict.ok).toBe(false);
    expect(verdict.message).toContain("1.0.0");
  });

  it("stops a tag that is not bundle-v<version>[-<n>]", () => {
    expect(
      bundlePublishVerdict({
        event: "push",
        ref: "refs/tags/bundle-vnext",
        appVersion: "1.0.0",
        onMain: true,
      }).ok
    ).toBe(false);
  });

  it("stops a tag whose commit is not on main", () => {
    const verdict = bundlePublishVerdict({
      event: "push",
      ref: "refs/tags/bundle-v1.0.0",
      appVersion: "1.0.0",
      onMain: false,
    });
    expect(verdict.ok).toBe(false);
    expect(verdict.message).toContain("main");
  });

  it("stops a tag when whether it is on main could not be checked", () => {
    expect(
      bundlePublishVerdict({
        event: "push",
        ref: "refs/tags/bundle-v1.0.0",
        appVersion: "1.0.0",
        onMain: null,
      }).ok
    ).toBe(false);
  });

  it("stops a push that is not a tag (a branch push)", () => {
    expect(
      bundlePublishVerdict({
        event: "push",
        ref: "refs/heads/main",
        appVersion: "1.0.0",
        onMain: true,
      }).ok
    ).toBe(false);
  });

  it("stops any other event", () => {
    expect(
      bundlePublishVerdict({
        event: "schedule",
        ref: "refs/heads/main",
        appVersion: "1.0.0",
        onMain: true,
      }).ok
    ).toBe(false);
  });
});
