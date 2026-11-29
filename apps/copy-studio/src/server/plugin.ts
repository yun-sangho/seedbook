import type { IncomingMessage } from "node:http";
import type { Plugin } from "vite";
import { handleStudioApi, type StudioBackend } from "./api.ts";

/**
 * 검수 앱의 API (`/api/*`) — dev 서버 미들웨어라 `vite` (serve) 에서만 있다. 레포의 카탈로그를 읽고 쓰고
 * (`@seedbook/copy/studio`), 저장하면 생성 파일을 다시 만든다 (`@seedbook/copy/catalog`). 그러면 앱 dev 서버는
 * HMR 로, Next 는 다시 읽어 `/api/copy` 가 새 문구를 내려준다.
 */
export function copyStudioApi({ repoRoot }: { repoRoot: string }): Plugin {
  return {
    name: "seedbook:copy-studio-api",
    apply: "serve",
    configureServer(server) {
      let backend: Promise<StudioBackend> | null = null;
      const load = async (): Promise<StudioBackend> => {
        // TS 패키지라 Vite 로 읽는다 (설정 파일은 Node 가 그대로 읽는다).
        const studio = (await server.ssrLoadModule(
          "@seedbook/copy/studio"
        )) as typeof import("@seedbook/copy/studio");
        const catalog = (await server.ssrLoadModule(
          "@seedbook/copy/catalog"
        )) as typeof import("@seedbook/copy/catalog");
        const hardcoded = (await server.ssrLoadModule(
          "@seedbook/copy/hardcoded-copy"
        )) as typeof import("@seedbook/copy/hardcoded-copy");
        return studio.createCopyStudio({
          repoRoot,
          scanRoots: hardcoded.SCAN_ROOTS,
          regenerate: () => {
            catalog.writeGeneratedFiles();
          },
        });
      };

      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url ?? "/", "http://localhost");
        if (!url.pathname.startsWith("/api/")) return next();
        try {
          backend ??= load();
          const body = req.method === "PUT" ? await readJson(req) : null;
          const result = handleStudioApi(await backend, req.method ?? "GET", url.pathname, body);
          res.statusCode = result.status;
          res.setHeader("content-type", "application/json; charset=utf-8");
          res.setHeader("cache-control", "no-store");
          res.end(JSON.stringify(result.body));
        } catch (error) {
          backend = null;
          server.config.logger.error(`[copy-studio] ${String(error)}`);
          res.statusCode = 500;
          res.setHeader("content-type", "application/json; charset=utf-8");
          res.end(JSON.stringify({ problems: [error instanceof Error ? error.message : "오류"] }));
        }
      });
    },
  };
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  const raw = Buffer.concat(chunks).toString("utf8");
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
