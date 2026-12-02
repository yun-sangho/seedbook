// @vitest-environment node
import { describe, expect, it } from "vitest";
import { slackSenderFromEnv, summarizeError } from "./job-alerts";

const WEBHOOK = "https://hooks.slack.test/services/T000/B000/secret";

function fakeFetch(respond: () => Promise<Response>) {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const fetchImpl = async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return respond();
  };
  return { calls, fetchImpl };
}

describe("slackSenderFromEnv", () => {
  it("is null without SLACK_ALERT_WEBHOOK_URL", () => {
    expect(slackSenderFromEnv({})).toBeNull();
    expect(slackSenderFromEnv({ SLACK_ALERT_WEBHOOK_URL: "  " })).toBeNull();
  });

  it("posts the text as JSON to the webhook", async () => {
    const { calls, fetchImpl } = fakeFetch(async () => new Response("ok"));
    const send = slackSenderFromEnv({ SLACK_ALERT_WEBHOOK_URL: WEBHOOK }, fetchImpl);

    expect(await send?.("daily-close failed")).toBe(true);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(WEBHOOK);
    expect(calls[0]?.init.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.init.body))).toEqual({ text: "daily-close failed" });
  });

  it("returns false instead of throwing when slack rejects or is unreachable", async () => {
    const rejected = fakeFetch(async () => new Response("no_service", { status: 404 }));
    const unreachable = fakeFetch(async () => {
      throw new TypeError("fetch failed");
    });

    expect(
      await slackSenderFromEnv({ SLACK_ALERT_WEBHOOK_URL: WEBHOOK }, rejected.fetchImpl)?.("x")
    ).toBe(false);
    expect(
      await slackSenderFromEnv({ SLACK_ALERT_WEBHOOK_URL: WEBHOOK }, unreachable.fetchImpl)?.("x")
    ).toBe(false);
  });

  it("gives up after the timeout", async () => {
    const hanging = async (_url: string, init: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init.signal?.addEventListener("abort", () => reject(init.signal?.reason));
      });
    const send = slackSenderFromEnv({ SLACK_ALERT_WEBHOOK_URL: WEBHOOK }, hanging, 20);

    expect(await send?.("x")).toBe(false);
  });
});

describe("summarizeError", () => {
  it("keeps the first line and masks addresses", () => {
    expect(
      summarizeError(
        "Error: connect failed postgres://user:pw@db.example.com:5432/app\n    at stack"
      )
    ).toBe("Error: connect failed <url>");
  });

  it("shortens long errors", () => {
    expect(summarizeError("x".repeat(1_000))).toHaveLength(301);
  });

  it("says when there is no error", () => {
    expect(summarizeError(null)).toBe("(no error recorded)");
  });
});
