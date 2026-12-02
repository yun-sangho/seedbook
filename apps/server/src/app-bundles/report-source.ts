import { createHmac } from "node:crypto";
import { isIPv4, isIPv6 } from "node:net";

/**
 * OTA 보고가 온 네트워크 (`app_bundle_report.source`). 보고 API 는 인증이 없어 기기 id 를 지어낼 수 있다 —
 * 그래서 자동 중단은 서로 다른 네트워크 수를 세고, 네트워크마다 보고 수를 제한한다 (`app-bundles.ts`).
 *
 * - 네트워크 = IPv4 /24, IPv6 /48. 한 사람이 쉽게 바꿀 수 있는 주소(같은 공유기·같은 회선의 IPv6 /64)를
 *   한 곳으로 묶는다.
 * - IP 는 남기지 않는다 — 서버 비밀값의 HMAC 앞 16자만 남긴다 (비밀값 없이는 IP 대역으로 되돌릴 수 없다).
 * - IP 는 운영 Caddy 가 붙이는 `X-Forwarded-For` 의 마지막 값이다 (Caddy 는 믿지 않는 곳에서 온 값을 지우고
 *   접속한 주소로 채운다). 주소를 알 수 없으면 모두 {@link UNKNOWN_SOURCE} 한 곳으로 센다 — 헤더를 빼서
 *   제한을 피하지 못하게.
 */

export const UNKNOWN_SOURCE = "unknown";

const HASH_LENGTH = 16;

function clientIp(request: Request): string | null {
  const forwarded = request.headers.get("x-forwarded-for");
  if (!forwarded) return null;
  const last = forwarded.split(",").at(-1)?.trim() ?? "";
  return last.length > 0 ? last : null;
}

/** IPv6 를 8개 16진수 묶음으로 편다 (`::` 줄임·끝의 IPv4 표기 포함). */
function ipv6Groups(ip: string): string[] | null {
  const [head = "", tail] = ip.split("::");
  const parse = (part: string): string[] => {
    if (part === "") return [];
    const groups = part.split(":");
    const last = groups.at(-1) ?? "";
    if (isIPv4(last)) {
      const [a = 0, b = 0, c = 0, d = 0] = last.split(".").map(Number);
      groups.splice(-1, 1, ((a << 8) | b).toString(16), ((c << 8) | d).toString(16));
    }
    return groups;
  };
  const left = parse(head);
  const right = tail === undefined ? [] : parse(tail);
  const missing = 8 - left.length - right.length;
  if (missing < 0 || (tail === undefined && missing !== 0)) return null;
  return [...left, ...Array<string>(missing).fill("0"), ...right].map((g) =>
    g.toLowerCase().padStart(4, "0")
  );
}

/** IP 가 속한 네트워크 (`v4:1.2.3`·`v6:2001:0db8:0001`). IP 가 아니면 null. */
export function networkOf(ip: string): string | null {
  const address = ip.split("%")[0] ?? "";
  if (isIPv4(address)) return `v4:${address.split(".").slice(0, 3).join(".")}`;
  if (!isIPv6(address)) return null;
  const groups = ipv6Groups(address);
  if (!groups) return null;
  // IPv4 를 담은 IPv6 (`::ffff:1.2.3.4`) 는 IPv4 로 본다.
  if (groups.slice(0, 5).every((g) => g === "0000") && groups[5] === "ffff") {
    const [hi = 0, lo = 0] = groups.slice(6).map((g) => Number.parseInt(g, 16));
    return `v4:${[hi >> 8, hi & 0xff, lo >> 8].join(".")}`;
  }
  return `v6:${groups.slice(0, 3).join(":")}`;
}

function hmac(secret: string, value: string): string {
  return createHmac("sha256", `app-bundle-report:${secret}`)
    .update(value)
    .digest("hex")
    .slice(0, HASH_LENGTH);
}

/** 요청이 온 네트워크의 HMAC (16진수 16자). 주소를 모르면 {@link UNKNOWN_SOURCE}. */
export function reportSource(request: Request, secret: string): string {
  const ip = clientIp(request);
  const network = ip ? networkOf(ip) : null;
  return network ? hmac(secret, network) : UNKNOWN_SOURCE;
}

/**
 * 보고에 붙은 로그인 사용자 (`app_bundle_report.reporter`). 자동 중단은 이 값이 있는 보고만, 사용자당
 * 하나로 센다. userId 를 그대로 남기지 않는다 — 보고 표를 사용자와 잇지 않게 (네트워크와 같은 HMAC).
 */
export function reportReporter(userId: string, secret: string): string {
  return hmac(secret, `user:${userId}`);
}
