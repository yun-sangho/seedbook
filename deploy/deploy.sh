#!/usr/bin/env bash
# 운영 서버에서 web(서버 컨테이너)을 이미지 태그 하나로 바꾼다. 실패하면 이전 태그로 되돌린다.
#
#   bash deploy.sh <이미지 태그 — 커밋 sha>
#
# 배포 워크플로(.github/workflows/deploy-server.yml)가 docker-compose.yml 과 같이 서버의 배포 폴더(~/seedbook)에 올려
# 배포 잠금(flock) 안에서 부른다. 손으로 롤백할 때도 같은 폴더에서 이전 sha 로 부른다 (잠금은 부르는 쪽 몫, deploy/README.md).
# 같은 폴더의 .env (비밀값·지금 태그 WEB_IMAGE_TAG) 를 compose 가 읽는다.
#
# 1. 새 태그 이미지를 받는다. 못 받으면 아무것도 바꾸지 않고 실패.
# 2. 컨테이너를 바꾸기 전에 새 이미지로 마이그레이션을 따로 적용한다 (`compose run --rm web … cli.js migrate`,
#    운영 명령과 같은 길). 실패하면 아무것도 바꾸지 않고 실패 — 지금 컨테이너가 그대로 돈다.
#    그래서 이때부터 3 의 교체까지 **옛 컨테이너가 새 스키마로 돈다**. 서버 스키마는 확장만이라
#    (packages/database/AGENTS.md "마이그레이션 규칙") 옛 서버가 그대로 돈다 — 규칙을 어긴 마이그레이션
#    (컬럼 삭제·이름 변경)은 여기서 옛 서버를 깨뜨린다. 예전처럼 새 컨테이너가 시작하며 적용하면 옛 컨테이너를
#    내린 뒤라, 마이그레이션이 길면(Caddy lb_try_duration 10s 넘게) 그동안 요청이 502 였다.
# 3. `up -d --wait` — 새 컨테이너가 compose healthcheck(/api/health)로 healthy 가 될 때까지 기다린다.
#    서버는 시작할 때도 마이그레이션을 적용하지만 2 에서 끝나 no-op 이다. healthy = 듣는 중.
# 4. 컨테이너 안 /api/health 의 version 이 태그와 같은지 본다 (태그가 커밋 sha 일 때).
# 5. 3·4 가 실패하면 새 컨테이너 로그 끝부분을 출력하고 .env 의 이전 태그로 다시 up --wait (자동 롤백), exit 1.
#    마이그레이션은 되돌리지 않는다 (확장만이라 이전 이미지가 새 스키마로 돈다).
#    성공하면 .env 의 WEB_IMAGE_TAG 를 새 태그로 적는다.
# 6. 성공했을 때만 옛 web:<sha> 이미지를 지운다 — 만든 시각으로 최근 KEEP 개(기본 5, 사이트 릴리스 보관 개수와 같게)와
#    지금 태그·이전 태그(롤백 대상)는 늘 남긴다. 지우기가 실패해도 배포는 성공이다.
#    지운 sha 로 롤백해도 1 의 pull 이 GHCR 에서 다시 받는다.
#
# 테스트: apps/server/test/deploy/deploy-script.test.ts (가짜 docker 로 흐름을 본다).
set -euo pipefail

NEW_TAG=${1:?usage: deploy.sh <image tag>}
# 마이그레이션 + 시작 시간. compose healthcheck 의 start_period(120s)보다 길게.
WAIT_TIMEOUT=${DEPLOY_WAIT_TIMEOUT:-180}
LOG_LINES=${DEPLOY_LOG_LINES:-80}
# 남길 web 이미지 수 (지금·이전 태그는 이 수와 상관없이 남긴다).
KEEP_IMAGES=${DEPLOY_KEEP_IMAGES:-5}
# compose 가 읽는 환경 파일. 운영은 기본값, 테스트·로컬 재현은 다른 이름을 넘긴다.
ENV_FILE=${DEPLOY_ENV_FILE:-.env}

cd "$(dirname "$0")"

env_value() {
  if [ -f "$ENV_FILE" ]; then sed -n "s/^$1=//p" "$ENV_FILE" | tail -n 1; fi
}

# .env 의 WEB_IMAGE_TAG 줄만 바꾼다 (다른 값·권한은 그대로).
write_tag() {
  local tmp="$ENV_FILE.tmp"
  touch "$ENV_FILE"
  (umask 077 && grep -v '^WEB_IMAGE_TAG=' "$ENV_FILE" > "$tmp" || true)
  printf 'WEB_IMAGE_TAG=%s\n' "$1" >> "$tmp"
  mv "$tmp" "$ENV_FILE"
}

# compose 는 shell env 를 .env 보다 앞에 둔다 — 태그는 명령마다 넘긴다.
compose() {
  local tag=$1
  shift
  WEB_IMAGE_TAG="$tag" docker compose --env-file "$ENV_FILE" "$@"
}

up() {
  compose "$1" up -d --wait --wait-timeout "$WAIT_TIMEOUT" --remove-orphans
}

# 컨테이너 안에서 /api/health 의 version (이미지에는 curl·wget 이 없다).
served_version() {
  compose "$1" exec -T web node -e \
    "fetch('http://127.0.0.1:'+(process.env.PORT||3001)+'/api/health').then(r=>r.json()).then(j=>console.log(j.version)).catch(()=>process.exit(1))"
}

is_sha() {
  [[ $1 =~ ^[0-9a-f]{40}$ ]]
}

# 새 이미지로 마이그레이션만 돌리는 일회용 컨테이너 (포트를 열지 않고, 끝나면 지운다).
migrate() {
  compose "$1" run --rm --no-deps -T web node apps/server/dist/cli.js migrate
}

# 성공한 배포 뒤 옛 web:<sha> 이미지를 지운다. 실패해도 배포는 성공이라 오류를 내지 않는다.
remove_old_images() {
  local repo=${WEB_IMAGE:-$(env_value WEB_IMAGE)}
  repo=${repo:-ghcr.io/yun-sangho/seedbook/web}
  local listing tag rank=0 removed=0
  if ! listing=$(docker images "$repo" --format '{{.CreatedAt}}\t{{.Tag}}'); then
    echo "[deploy] could not list $repo images — skipped cleanup" >&2
    return 0
  fi
  # 만든 시각(같은 호스트라 같은 시간대) 내림차순 = 새것부터.
  while IFS=$'\t' read -r _ tag; do
    is_sha "$tag" || continue
    rank=$((rank + 1))
    if [ "$rank" -le "$KEEP_IMAGES" ] || [ "$tag" = "$NEW_TAG" ] || [ "$tag" = "$PREV_TAG" ]; then
      continue
    fi
    if docker image rm "$repo:$tag" > /dev/null; then
      removed=$((removed + 1))
    else
      echo "[deploy] could not remove $repo:$tag — left it" >&2
    fi
  done < <(printf '%s\n' "$listing" | sort -r)
  echo "[deploy] removed $removed old web images (kept the newest $KEEP_IMAGES, $NEW_TAG and $PREV_TAG)"
}

PREV_TAG=$(env_value WEB_IMAGE_TAG)
PREV_TAG=${PREV_TAG:-latest}
echo "[deploy] web: $PREV_TAG -> $NEW_TAG"

if ! compose "$NEW_TAG" pull web; then
  echo "[deploy] could not pull web:$NEW_TAG — nothing changed, web stays on $PREV_TAG" >&2
  exit 1
fi

echo "[deploy] applying migrations with web:$NEW_TAG (web:$PREV_TAG keeps serving)"
if ! migrate "$NEW_TAG"; then
  echo "::error::[deploy] migrations with web:$NEW_TAG failed — nothing changed, web stays on $PREV_TAG" >&2
  exit 1
fi

failure=""
if ! up "$NEW_TAG"; then
  failure="web:$NEW_TAG did not become healthy (exited, unhealthy or still starting after ${WAIT_TIMEOUT}s)"
elif is_sha "$NEW_TAG"; then
  version=$(served_version "$NEW_TAG" || true)
  if [ "$version" != "$NEW_TAG" ]; then
    failure="web:$NEW_TAG serves /api/health version '${version:-?}'"
  fi
fi

if [ -z "$failure" ]; then
  write_tag "$NEW_TAG"
  compose "$NEW_TAG" ps
  echo "[deploy] web:$NEW_TAG is healthy"
  remove_old_images || true
  docker image prune -f || true
  exit 0
fi

echo "::error::[deploy] $failure — rolling back to web:$PREV_TAG" >&2
echo "[deploy] last $LOG_LINES log lines of the new container:" >&2
compose "$NEW_TAG" logs --no-color --tail "$LOG_LINES" web >&2 || true
compose "$NEW_TAG" ps -a >&2 || true

if up "$PREV_TAG"; then
  write_tag "$PREV_TAG"
  echo "[deploy] rolled back: web:$PREV_TAG is healthy" >&2
else
  echo "::error::[deploy] rollback to web:$PREV_TAG did not become healthy — production may be down" >&2
  compose "$PREV_TAG" logs --no-color --tail "$LOG_LINES" web >&2 || true
fi
exit 1
