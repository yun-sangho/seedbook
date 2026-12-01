import { describe, expect, it } from "vitest";
import { buildAppContentSecurityPolicy, buildSiteContentSecurityPolicy } from "./csp";

function directives(policy: string): Map<string, string[]> {
  return new Map(
    policy
      .split(";")
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const [name, ...values] = part.split(/\s+/);
        return [name, values] as [string, string[]];
      })
  );
}

describe("buildSiteContentSecurityPolicy", () => {
  it("allows the site's own bundles without a nonce (pages are prerendered files)", () => {
    expect(directives(buildSiteContentSecurityPolicy()).get("script-src")).toEqual(["'self'"]);
  });

  it("blocks plugins, base tag hijacking and framing", () => {
    const policy = directives(buildSiteContentSecurityPolicy());

    expect(policy.get("object-src")).toEqual(["'none'"]);
    expect(policy.get("base-uri")).toEqual(["'self'"]);
    expect(policy.get("frame-ancestors")).toEqual(["'none'"]);
    expect(policy.get("form-action")).toEqual(["'self'"]);
  });

  it("limits network requests to the same origin", () => {
    const policy = directives(buildSiteContentSecurityPolicy());

    expect(policy.get("default-src")).toEqual(["'self'"]);
    expect(policy.get("connect-src")).toEqual(["'self'"]);
  });

  it("loads images only from the same origin (no Kakao profile images)", () => {
    const policy = directives(buildSiteContentSecurityPolicy());

    expect(policy.get("img-src")).toEqual(["'self'", "blob:", "data:"]);
  });

  it("upgrades insecure requests", () => {
    expect(directives(buildSiteContentSecurityPolicy()).has("upgrade-insecure-requests")).toBe(
      true
    );
  });
});

describe("buildAppContentSecurityPolicy", () => {
  it("allows the app bundle's own scripts without a nonce (index.html is a static file)", () => {
    const policy = directives(buildAppContentSecurityPolicy({ isDev: false }));

    expect(policy.get("script-src")).toEqual(["'self'"]);
  });

  it("adds unsafe-eval in development only (React dev error stacks use eval)", () => {
    const dev = directives(buildAppContentSecurityPolicy({ isDev: true }));
    const prod = directives(buildAppContentSecurityPolicy({ isDev: false }));

    expect(dev.get("script-src")).toContain("'unsafe-eval'");
    expect(prod.get("script-src")).not.toContain("'unsafe-eval'");
  });

  it("upgrades insecure requests in production but not on the http dev server", () => {
    const prod = directives(buildAppContentSecurityPolicy({ isDev: false }));
    const dev = directives(buildAppContentSecurityPolicy({ isDev: true }));

    expect(prod.has("upgrade-insecure-requests")).toBe(true);
    expect(dev.has("upgrade-insecure-requests")).toBe(false);
  });

  it("keeps the site's limits for everything but frame-ancestors in production", () => {
    const app = directives(buildAppContentSecurityPolicy({ isDev: false }));
    const site = directives(buildSiteContentSecurityPolicy());
    site.delete("frame-ancestors");

    expect(app).toEqual(site);
  });

  it("leaves out frame-ancestors in the <meta> form (browsers ignore it there)", () => {
    const meta = directives(buildAppContentSecurityPolicy({ isDev: false }));

    expect(meta.has("frame-ancestors")).toBe(false);
    expect(meta.get("object-src")).toEqual(["'none'"]);
  });

  it("lets the app bundle reach its API server", () => {
    const meta = directives(
      buildAppContentSecurityPolicy({
        isDev: false,
        apiOrigins: ["https://seedbook.boogie.ing"],
      })
    );

    expect(meta.get("connect-src")).toEqual(["'self'", "https://seedbook.boogie.ing"]);
  });
});
