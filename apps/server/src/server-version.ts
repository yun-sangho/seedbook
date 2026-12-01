/** 배포한 이미지의 커밋 sha (`SEEDBOOK_APP_BUILD`, Dockerfile 의 `APP_BUILD`). 로컬은 `dev`. */
export function serverVersion(env: NodeJS.ProcessEnv = process.env): string {
  return env.SEEDBOOK_APP_BUILD || "dev";
}
