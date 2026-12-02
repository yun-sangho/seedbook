#!/usr/bin/env bash
# 운영 호스트에서 소개 사이트(apps/site 빌드 결과)를 바꾼다 — Caddy 가 current/_site/ 를 정적 파일로 준다
# (deploy/caddy/seedbook.caddy).
#
#   bash deploy-site.sh <사이트 빌드 tar.gz> <버전 — 커밋 sha>   새 릴리스를 올리고 current 를 바꾼다
#   bash deploy-site.sh rollback [<릴리스 이름>]                 current 를 그 릴리스(없으면 바로 이전 것)로 되돌린다
#
# 배포 워크플로(.github/workflows/deploy-site.yml)가 이 파일과 tar.gz 를 사이트 폴더(/srv/seedbook-site)의 .upload/ 에
# 올려 부른다. 손으로 롤백할 때도 같은 폴더에서 부른다 (deploy/README.md "소개 사이트").
#
# 폴더: <사이트 폴더>/releases/<UTC 시각>-<sha 앞 12자>/_site/  (빌드 결과 + version.json)
#       <사이트 폴더>/current → releases/<…>   (심볼릭 링크)
# 1. 새 릴리스를 임시 폴더에 풀고, 페이지 HTML 이 다 있는지 본다. 없으면 아무것도 바꾸지 않고 실패.
# 2. version.json({"version":"<sha>"}) 을 넣는다 — 머지 큐 배포 확인(scripts/check-deploy.mjs)이 /_site/version.json 을 본다.
# 3. current 링크를 새 이름으로 만든 뒤 rename 으로 바꾼다 — 요청은 옛 릴리스나 새 릴리스 중 하나를 온전히 본다.
# 4. 최근 릴리스 KEEP 개(기본 5)만 남긴다 (current 는 늘 남긴다). 옛 HTML 을 받은 브라우저가 옛 번들을 받을 수 있다.
#
# 테스트: apps/server/test/deploy/deploy-site-script.test.ts
set -euo pipefail

SITE_ROOT=${SITE_ROOT:-/srv/seedbook-site}
KEEP=${SITE_KEEP:-5}
REQUIRED_FILES=(index.html terms.html privacy.html 404.html)

cd "$SITE_ROOT"
mkdir -p releases

# 배포·롤백이 겹치지 않게 한 번에 하나만. 프로세스가 끝나면(SSH 끊김 포함) 잠금이 풀린다.
exec 9>.deploy.lock
flock -w 600 9

# current 링크를 releases/<이름> 으로 원자적으로 바꾼다 (GNU mv -T, macOS 테스트는 mv -h).
point_current() {
  ln -sfn "releases/$1" current.next
  mv -Tf current.next current 2>/dev/null || mv -hf current.next current
  echo "[deploy-site] current -> releases/$1"
}

current_release() {
  if [ -L current ]; then basename "$(readlink current)"; fi
}

# 이름이 시각으로 시작해 이름 순서 = 올린 순서.
releases_oldest_first() {
  find releases -mindepth 1 -maxdepth 1 -type d ! -name '.*' -exec basename {} \; | sort
}

if [ "${1:-}" = rollback ]; then
  target=${2:-}
  current=$(current_release)
  if [ -z "$target" ]; then
    target=$(releases_oldest_first | awk -v cur="$current" '$0 == cur { print prev; exit } { prev = $0 }')
  fi
  if [ -z "$target" ] || [ ! -d "releases/$target/_site" ]; then
    echo "[deploy-site] no release to roll back to (current: ${current:-none}); releases:" >&2
    releases_oldest_first >&2
    exit 1
  fi
  point_current "$target"
  exit 0
fi

ARCHIVE=${1:?usage: deploy-site.sh <site.tar.gz> <version> | deploy-site.sh rollback [<release>]}
VERSION=${2:?usage: deploy-site.sh <site.tar.gz> <version>}

name="$(date -u +%Y%m%dT%H%M%SZ)-${VERSION:0:12}"
staging="releases/.staging-$name"
rm -rf "$staging"
mkdir -p "$staging/_site"
tar -xzf "$ARCHIVE" -C "$staging/_site"

for file in "${REQUIRED_FILES[@]}"; do
  if [ ! -f "$staging/_site/$file" ]; then
    rm -rf "$staging"
    echo "::error::[deploy-site] the site build has no $file — current stays on $(current_release)" >&2
    exit 1
  fi
done

printf '{"version":"%s"}\n' "$VERSION" > "$staging/_site/version.json"
# Caddy(caddy 사용자)가 읽을 수 있게.
chmod -R a+rX "$staging"
mv "$staging" "releases/$name"
point_current "$name"

current=$(current_release)
releases_oldest_first | awk -v keep="$KEEP" '{ names[NR] = $0 } END { for (i = 1; i <= NR - keep; i++) print names[i] }' | while read -r old; do
  if [ "$old" != "$current" ]; then rm -rf "releases/$old"; fi
done
echo "[deploy-site] site $VERSION is live"
