/**
 * dev 시나리오 시드는 로컬 dev·테스트 DB 에서만 돈다. 운영(Supabase)을 가리키면 거절한다.
 *
 * - `NODE_ENV=production` 이면 거절.
 * - DB 호스트가 로컬 (localhost / 127.0.0.1 / ::1 / 도커의 postgres) 이어야 한다.
 * - DB 이름이 dev·슬롯·테스트 DB (`seedbook`, `seedbook_sN`, 그 `_test`) 여야 한다.
 */

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "postgres"]);
const DEV_DATABASE_NAME = /^seedbook(_s\d+)?(_test)?$/;

interface DatabaseTarget {
  host: string;
  name: string;
}

/**
 * 연결 문자열의 host·DB 이름. `postgresql://[user[:pass]@]host[:port][/db][?...]` — 비밀번호에 URL 로
 * 못 읽는 문자가 있어도, user 정보가 없어도 된다. 알아볼 수 없으면 빈 문자열 (→ 거절).
 */
export function databaseTarget(url: string): DatabaseTarget {
  const rest = url.replace(/^[a-z]+:\/\//i, "");
  const atIndex = rest.lastIndexOf("@");
  const afterAuth = atIndex >= 0 ? rest.slice(atIndex + 1) : rest;
  const [hostPart = "", pathPart = ""] = afterAuth.split(/\/(.*)/s);
  const hostAndPort = hostPart.split("?")[0] ?? "";
  const host = hostAndPort.startsWith("[")
    ? hostAndPort.slice(1, hostAndPort.indexOf("]"))
    : (hostAndPort.split(":")[0] ?? "");
  const name = decodeURIComponent(pathPart.split("?")[0] ?? "");
  return { host, name };
}

/** 이 환경에서 시나리오를 써도 되면 null, 아니면 거절 이유. */
export function devDatabaseProblem(env: {
  NODE_ENV?: string;
  DATABASE_URL?: string;
}): string | null {
  if (env.NODE_ENV === "production") return "NODE_ENV=production 에서는 시나리오를 쓰지 않는다";
  if (!env.DATABASE_URL) return "DATABASE_URL 이 없다";
  const { host, name } = databaseTarget(env.DATABASE_URL);
  if (!LOCAL_HOSTS.has(host)) return `로컬 DB 가 아니다 (host: ${host || "?"})`;
  if (!DEV_DATABASE_NAME.test(name)) return `dev·테스트 DB 가 아니다 (DB: ${name || "?"})`;
  return null;
}

export function assertDevDatabase(env: { NODE_ENV?: string; DATABASE_URL?: string }): void {
  const problem = devDatabaseProblem(env);
  if (problem) throw new Error(`[dev-scenarios] ${problem}`);
}
