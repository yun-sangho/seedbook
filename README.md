# Seedbook

투자 계좌·보유 종목, 포트폴리오(목표 비중), 리밸런싱을 다루는 앱이다.

- `apps/mobile` — 앱 화면 (Vite + React SPA) + 네이티브 앱 셸 (Capacitor)
- `apps/server` — 서버 (Hono — API·운영 웹·스케줄러)
- `apps/site` — 소개 사이트 (Vite + React, prerender)
- `apps/copy-studio` — 문구 검수 앱 (dev 전용)
- `packages/` — `domain` (서버·앱 공용 순수 TS), `database` (Drizzle ORM), `copy` (문구 카탈로그), 공용 설정

Turborepo + pnpm workspaces, Node >= 24 (`.nvmrc`).

```bash
pnpm install
pnpm dev     # 앱·서버·소개 사이트·문구 검수 앱
```

명령·개발 환경·구조·규칙은 [`AGENTS.md`](AGENTS.md) 와 각 폴더의 `AGENTS.md` 를 본다.
