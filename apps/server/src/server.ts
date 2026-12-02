import type { AddressInfo } from "node:net";
import { serve } from "@hono/node-server";
import { db } from "@seedbook/database";
import { SHUTDOWN_WAIT_MS, startSchedulerFromEnv } from "@server/scheduler/scheduler";
import { createWebApp, type WebAppOptions } from "@server/web";

/**
 * 서버 하나를 띄운다: 웹(`web.ts` — `/api`·`public/` 파일·앱 경로 redirect)을 `@hono/node-server` 로 `port` 에서 듣고,
 * 서버 스케줄러(`scheduler/`)를 `SCHEDULER=on` 일 때만 켠다 (기본 꺼짐 — 운영 compose 가 켠다).
 * 운영은 `main.ts`, dev 는 `scripts/dev-server.mjs` 가 부른다 (dev 는 코드가 바뀌면 닫고 다시 띄운다).
 *
 * `hostname` 을 주지 않으면 모든 주소에서 듣는다 (운영 컨테이너). `HOSTNAME` 환경변수는 보지 않는다 — Docker 가
 * 컨테이너 id 로 채운다. dev 는 `SEEDBOOK_DEV_LISTEN_HOST` (기본 `127.0.0.1`) 를 넘긴다.
 */

export type ServerHandle = {
  port: number;
  /** 새 연결을 받지 않고 스케줄러 작업을 기다린 뒤 닫는다. `force` 면 열린 연결도 바로 끊는다 (dev 재시작). */
  close(options?: { force?: boolean }): Promise<void>;
};

export async function startServer({
  port,
  hostname,
  env = process.env,
  ...web
}: WebAppOptions & {
  port: number;
  hostname?: string;
  env?: NodeJS.ProcessEnv;
}): Promise<ServerHandle> {
  const app = createWebApp(web);
  const server = await new Promise<ReturnType<typeof serve>>((resolve, reject) => {
    const listening = serve({ fetch: app.fetch, port, hostname }, () => resolve(listening));
    listening.once("error", reject);
  });
  const scheduler = startSchedulerFromEnv(db, env);

  return {
    port: (server.address() as AddressInfo).port,
    async close({ force = false } = {}) {
      const closed = new Promise<void>((resolve) => server.close(() => resolve()));
      if (force && "closeAllConnections" in server) server.closeAllConnections();
      await scheduler?.stop(SHUTDOWN_WAIT_MS);
      await closed;
    },
  };
}
