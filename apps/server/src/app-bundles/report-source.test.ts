import { describe, expect, it } from "vitest";
import { networkOf, reportReporter, reportSource, UNKNOWN_SOURCE } from "./report-source";

const from = (forwardedFor: string | null) =>
  new Request("http://localhost/api/app-bundle/reports", {
    method: "POST",
    headers: forwardedFor === null ? {} : { "x-forwarded-for": forwardedFor },
  });

describe("networkOf", () => {
  it("groups IPv4 addresses by /24", () => {
    expect(networkOf("203.0.113.7")).toBe("v4:203.0.113");
  });

  it("groups IPv6 addresses by /48", () => {
    expect(networkOf("2001:db8:1:2::5")).toBe("v6:2001:0db8:0001");
  });

  it("treats an IPv4-mapped IPv6 address as IPv4", () => {
    expect(networkOf("::ffff:203.0.113.7")).toBe("v4:203.0.113");
  });

  it("returns null for something that is not an IP", () => {
    expect(networkOf("not-an-ip")).toBeNull();
  });
});

describe("reportSource", () => {
  it("gives addresses on the same /24 the same source", () => {
    expect(reportSource(from("203.0.113.7"), "s")).toBe(reportSource(from("203.0.113.200"), "s"));
  });

  it("gives different networks different sources", () => {
    expect(reportSource(from("203.0.113.7"), "s")).not.toBe(
      reportSource(from("198.51.100.7"), "s")
    );
  });

  it("does not keep the address itself", () => {
    expect(reportSource(from("203.0.113.7"), "s")).toMatch(/^[0-9a-f]{16}$/);
  });

  it("uses the last X-Forwarded-For entry (the one the proxy added)", () => {
    expect(reportSource(from("198.51.100.1, 203.0.113.7"), "s")).toBe(
      reportSource(from("203.0.113.7"), "s")
    );
  });

  it("puts requests without a client address in one shared source", () => {
    expect(reportSource(from(null), "s")).toBe(UNKNOWN_SOURCE);
    expect(reportSource(from("garbage"), "s")).toBe(UNKNOWN_SOURCE);
  });
});

describe("reportReporter", () => {
  it("gives the same user the same value", () => {
    expect(reportReporter("user-1", "s")).toBe(reportReporter("user-1", "s"));
  });

  it("tells users apart", () => {
    expect(reportReporter("user-1", "s")).not.toBe(reportReporter("user-2", "s"));
  });

  it("does not store the user id itself", () => {
    expect(reportReporter("user-1", "s")).toMatch(/^[0-9a-f]{16}$/);
  });
});
