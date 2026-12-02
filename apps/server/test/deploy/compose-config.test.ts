import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// 운영 docker-compose.yml 의 서비스마다 컨테이너 로그 상한이 있어야 한다 — 운영 호스트에 Docker 기본값
// (/etc/docker/daemon.json)이 없어, 없으면 json-file 로그가 디스크를 채울 때까지 쌓인다.

const COMPOSE = readFileSync(resolve(__dirname, "../../../../docker-compose.yml"), "utf8");

/** `services:` 아래 서비스 이름 → 그 서비스 블록 (들여쓰기 2칸 이름 줄부터 다음 이름 줄 전까지). */
function services(): Map<string, string> {
  const body = COMPOSE.split(/^services:\n/m)[1] ?? "";
  const result = new Map<string, string>();
  let name: string | null = null;
  for (const line of body.split("\n")) {
    if (/^\S/.test(line)) break;
    const header = /^ {2}([\w-]+):\s*$/.exec(line);
    if (header?.[1]) {
      name = header[1];
      result.set(name, "");
    } else if (name) {
      result.set(name, `${result.get(name)}${line}\n`);
    }
  }
  return result;
}

const MIB = 1024 * 1024;

function bytes(size: string): number {
  const match = /^(\d+)([km])$/.exec(size);
  if (!match) return Number.NaN;
  return Number(match[1]) * (match[2] === "m" ? MIB : 1024);
}

describe("docker-compose.yml", () => {
  it("has the web service", () => {
    expect([...services().keys()]).toContain("web");
  });

  it.each([...services().entries()])("caps %s container logs", (_name, block) => {
    expect(block).toMatch(/^ {4}logging:\n {6}driver: json-file\n {6}options:$/m);
    const size = /^ {8}max-size: "(\w+)"$/m.exec(block)?.[1] ?? "";
    const files = Number(/^ {8}max-file: "(\d+)"$/m.exec(block)?.[1]);
    expect(Number.isInteger(files) && files > 0).toBe(true);
    expect(bytes(size) * files).toBeLessThanOrEqual(100 * MIB);
  });
});
