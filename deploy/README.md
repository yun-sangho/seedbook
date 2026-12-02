# 운영 배포 (서버 web · 소개 사이트)

운영은 Hono 서버 컨테이너 하나다 — compose 서비스 `web`, 이미지 `ghcr.io/<owner>/<repo>/web`, 포트 `127.0.0.1:3001`, 호스트 Caddy 뒤.
소개 사이트(apps/site)는 서버 이미지에 없다 — 호스트 Caddy 가 `/srv/seedbook-site/current/_site/` 를 정적 파일로 준다 (아래 "소개 사이트").
서버는 시작할 때 마이그레이션(advisory lock, 실패하면 듣지 않고 exit 1) → 듣기 → 스케줄러 순서로 돈다.

| 파일                                  | 하는 일                                                                                                                                                                                                                                                                                                  |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.github/workflows/deploy-server.yml` | main push(서버 이미지 경로) · `Run workflow`(`image_tag` 를 주면 빌드 없이 그 이미지로 배포만): CI(push 는 서버 검사만, 수동은 전부) → 이미지 빌드·push(`latest`·`<sha>`) → 서버에 `docker-compose.yml`·`deploy/deploy.sh` 를 올리고 `.env` 를 쓴 뒤 `deploy.sh <sha>` → 공개 `/api/health` version 확인 |
| `.github/workflows/deploy-site.yml`   | main push(사이트 경로) · `Run workflow`: 검사(push 는 사이트 테스트, 수동은 CI 전부) → 사이트 빌드 → tar.gz·`deploy-site.sh` 를 `/srv/seedbook-site/.upload/` 에 올려 `deploy-site.sh <tar.gz> <sha>` → 공개 `/_site/version.json`·페이지 CSP 확인                                                       |
| `deploy/deploy-site.sh`               | 호스트에서 사이트 릴리스를 풀고 `current` 링크를 원자적으로 바꾼다. 최근 5개 보관, `rollback`                                                                                                                                                                                                            |
| `deploy/deploy.sh`                    | 서버에서 web 을 태그 하나로 바꾼다. healthy 가 아니면 이전 태그로 되돌린다                                                                                                                                                                                                                               |
| `docker-compose.yml`                  | web 서비스 + healthcheck(`/api/health`, node fetch)                                                                                                                                                                                                                                                      |
| `deploy/caddy/seedbook.caddy`         | 운영 Caddyfile 의 seedbook 블록 예시 (손으로 반영) — 사이트 정적 파일·헤더, 나머지는 web 으로                                                                                                                                                                                                            |
| `.github/actions/deploy-ssh`          | 두 배포 워크플로가 운영 호스트에 붙는 `ssh deploy` 설정. 호스트 ed25519 키 지문이 Variable `DEPLOY_HOST_FINGERPRINT` 와 같을 때만 known_hosts 에 적는다 (다르면 연결하지 않고 실패)                                                                                                                      |
| `scripts/check-deploy.mjs`            | 머지 큐 배포 확인: 배포 run 성공 + 운영 `/api/health`(web)·`/_site/version.json`(사이트) version 이 머지 커밋(또는 그 뒤 main 커밋)                                                                                                                                                                      |

## deploy.sh 흐름

서버의 배포 폴더(`~/seedbook`)에서 배포 잠금(`.deploy.lock`, flock) 안에서 돈다. 같은 폴더의 `.env` 가 비밀값과 지금 태그(`WEB_IMAGE_TAG`)를 갖는다.

1. `docker compose pull web` (새 태그). 못 받으면 아무것도 바꾸지 않고 실패.
2. **교체 전 마이그레이션**: `docker compose run --rm --no-deps -T web node apps/server/dist/cli.js migrate` — 새 이미지의 일회용 컨테이너로 마이그레이션만 적용한다 (운영 명령 `migrate` 와 같다, 포트를 열지 않는다). 실패하면 아무것도 바꾸지 않고 실패 — 지금 컨테이너가 그대로 돈다 (job 출력에 마이그레이션 오류가 남는다).
3. `docker compose up -d --wait --wait-timeout 180 --remove-orphans` — 옛 컨테이너를 SIGTERM 으로 내리고 새 컨테이너가 healthy 가 될 때까지 기다린다. 서버는 시작할 때도 마이그레이션을 적용하지만 2 에서 끝나 no-op 이다. 컨테이너가 죽어 재시작 중이면 바로 실패한다.
4. 컨테이너 안 `/api/health` 의 `version` 이 태그(sha)와 같은지.
5. 실패하면 새 컨테이너 로그 끝 80줄을 job 출력에 남기고 `.env` 의 이전 태그로 다시 `up --wait` (자동 롤백) 한 뒤 exit 1 — 배포 job 이 실패하고 머지 큐에 `[배포 확인 실패]` 가 간다. 성공하면 `.env` 의 `WEB_IMAGE_TAG` 를 새 태그로 적는다.
6. 성공했을 때만 **옛 이미지 정리**: `web:<sha>` 이미지 중 만든 시각으로 최근 5개(`DEPLOY_KEEP_IMAGES`, 사이트 릴리스 보관 개수와 같다)와 지금 태그·이전 태그(롤백 대상)를 남기고 `docker image rm` 한다 (`latest` 등 sha 가 아닌 태그는 건드리지 않는다). 그 뒤 태그 없는 이미지를 `docker image prune -f`. 지우기가 실패해도 배포는 성공이다 — 출력의 `removed N old web images` 로 본다. 지운 sha 로 롤백해도 1 의 pull 이 GHCR 에서 다시 받는다.

마이그레이션은 되돌리지 않는다. 스키마는 확장만이라(`packages/database/AGENTS.md` "마이그레이션 규칙") 이전 이미지가 새 스키마에서 돈다. 2 부터 3 의 교체까지 **옛 컨테이너가 새 스키마로 잠깐 같이 돈다** — 확장만 지키면 문제없고, 규칙을 어긴 마이그레이션(컬럼 삭제·이름 변경)은 이때 옛 서버를 깨뜨린다. 예전(새 컨테이너가 시작하며 적용)에는 옛 컨테이너를 내린 뒤 마이그레이션이 돌아, 길면(`lb_try_duration` 10초 넘게) 그동안 502 였다.

## 롤백 · 수동 재배포

- **롤백(권장, 빌드 없음)**: `gh workflow run deploy-server.yml -f image_tag=<이전 sha 40자>` 또는 Actions 의 `Run workflow` 에 `image_tag` 를 넣는다. CI·이미지 빌드를 건너뛰고 GHCR 에 이미 있는 그 이미지로 지금 main 의 deploy job(compose·`deploy.sh`·`.env` 쓰기)만 돈다 — 1분 남짓. 태그 모양이 틀리거나 GHCR 에 없으면 서버에 연결하기 전에 실패한다. 공개 `/api/health` 의 version 이 그 sha 인지까지 본다. 운영 env(Secret 교체)만 다시 적을 때도 지금 sha 로 같은 길을 쓴다. 운영 재배포라 사용자 승인 뒤.
  - 롤백하는 동안 머지 큐를 멈춘다 — 같은 concurrency 그룹이라 대기 중인 롤백 run 은 다음 main push run 에 밀려 취소되고, 머지 큐 배포 확인은 운영 version 이 머지 커밋이 아니라 실패로 본다.
  - `dist/cli.js` 가 없는 #213 전 이미지는 `deploy.sh` 의 마이그레이션 단계에서 멈춘다 (아무것도 안 바뀜) — 그런 sha 는 아래 재배포로.
- **재배포**: `gh workflow run deploy-server.yml --ref <브랜치·태그>` (`image_tag` 비움). 그 ref 의 코드로 CI → 이미지 빌드 → 배포한다 (5분+). 그 ref 의 워크플로 파일이 돌므로 파일 이름을 바꾸기 전(2026-12) 커밋은 이 이름으로 고를 수 없다 — 롤백은 `image_tag` 로 한다.
- **서버에서 바로**: 이미 GHCR 에 있는 이전 이미지로. GitHub Actions 를 못 쓸 때만. 운영 서버 손대기라 사용자 승인 뒤.

  ```bash
  cd ~/seedbook && flock .deploy.lock bash deploy.sh <이전 sha>
  ```

  같은 검사(마이그레이션·healthy·version)를 거치고, 실패하면 지금 태그로 돌아간다. 다음 main 배포가 다시 최신으로 바꾼다. 옛 이미지의 마이그레이션은 이미 적용된 것뿐이라 no-op 이다. 단 `dist/cli.js` 가 없는 #213 전 이미지는 2 의 마이그레이션 단계에서 멈추니(아무것도 안 바뀜) 그런 sha 는 위 재배포로 되돌린다.
- `deploy.sh` 를 들이기 전 커밋으로 `Run workflow` 하면 그 커밋의 옛 워크플로(`deploy-service.yml`, healthcheck·롤백 없음)가 돈다. 그래도 `.env` 의 `WEB_IMAGE_TAG` 를 이어 쓰므로 다음 배포는 정상이다.

## 이름과 옛 키

- 서비스·이미지 이름은 `web` 그대로다 (서버 `server` 로 바꾸지 않았다). 바꾸면 이전 sha 로 `Run workflow` 한 롤백이 옛 compose(`web`)와 새 이름 사이를 오가며 컨테이너·태그 키(`WEB_IMAGE_TAG`)·GHCR 이미지 경로·운영 명령(`docker compose exec web …`)이 둘로 갈린다. 얻는 것은 이름뿐이라 그대로 둔다.
- 서버 `.env` 의 `CRAWLER_IMAGE_TAG`(합치기 전 stock-crawler 태그)·`IMAGE_TAG`(서비스별 태그 이전 공용 키)는 이제 적지 않는다 — 배포가 `.env` 를 새로 쓰면서 사라진다. 합치기(#213) 전 커밋으로 `Run workflow` 하면 그 커밋의 compose 가 crawler 를 `latest`(GHCR 에 마지막으로 올라간 crawler 이미지 = 마지막 배포 태그)로 띄운다.
- 서비스별 올리기 자리 `.compose/<서비스>/` 는 배포가 지운다 (지금은 `.deploy/<run>/` 에 올리고 잠금 안에서 옮긴 뒤 지운다).

## 소개 사이트

Caddy 가 사이트 빌드 결과를 정적 파일로 준다. 서버(web)는 사이트를 주지 않는다 (2026-12 옮김 — 전에는 서버 이미지가 사이트를 빌드해 `apps/server/src/site/static-site.ts` 로 줬다).

| 주소                                                                                                      | 누가                                         | 헤더                                                         |
| --------------------------------------------------------------------------------------------------------- | -------------------------------------------- | ------------------------------------------------------------ |
| `/` · `/terms(/<버전>)` · `/privacy(/<버전>)`                                                             | Caddy (`_site/{index,terms,privacy}.html`)   | CSP·HSTS·nosniff·Referrer-Policy, `Cache-Control: no-cache`  |
| `/_site/*`                                                                                                | Caddy (파일)                                 | 같은 보안 헤더, `/_site/assets/*` 1년 immutable, 그 밖 1시간 |
| `/api/*`                                                                                                  | web                                          | 서버가 붙인다 (404 도 그대로)                                |
| 앱 경로(`/home` 등 → `/` 307)·옛 `/m/*`·끝 `/`(308)·`/favicon.ico`·`/icon.svg`·`/apple-icon.png`·`/sw.js` | web                                          | 서버가 붙인다                                                |
| 그 밖                                                                                                     | web 이 404 → Caddy 가 `_site/404.html` (404) | 페이지와 같다                                                |

페이지·`/_site/*` 는 파일이 있을 때만 Caddy 가 주고, 없으면 web 으로 넘긴다 — 그래서 Caddy 블록을 사이트 첫 배포 전에 반영해도 그때까지는 예전처럼 서버가 답한다.
CSP(`apps/mobile/src/lib/csp.ts`)·보안 헤더(`apps/server/src/web.ts`)·페이지 주소(`apps/site/src/pages.ts`)가 예시와 어긋나면 `apps/server/test/deploy/caddy-config.test.ts` 가 실패한다 — 예시를 고치고 운영 Caddyfile 에 손으로 반영한다.

### 폴더 (호스트)

```
/srv/seedbook-site/
  deploy-site.sh                       배포가 매번 올린다
  current -> releases/<UTC 시각>-<sha12>   Caddy root (/srv/seedbook-site/current)
  releases/<…>/_site/                  빌드 결과 + version.json ({"version":"<sha>"})
  .upload/<run>/                       배포 중에만
  .deploy.lock                         flock
```

### 처음 한 번 (사용자 승인 뒤, 손으로)

1. `ssh oracle` → `sudo mkdir -p /srv/seedbook-site && sudo chown ubuntu:ubuntu /srv/seedbook-site` (배포 사용자 `DEPLOY_USER` 가 쓰고, caddy 사용자는 읽기만 — `deploy-site.sh` 가 `a+rX` 로 푼다).
2. Caddy 블록 반영 (아래 "Caddy 반영"). 파일이 아직 없으니 동작은 그대로다 (`/nope` 같은 없는 주소만 사이트 404 페이지 대신 빈 404).
3. 이 PR 을 머지한다 → `deploy-site.yml` 이 사이트를 올리고(Caddy 가 바로 준다), `deploy-server.yml` 이 사이트 없는 서버로 바꾼다. 사이트 배포가 서버 배포(이미지 빌드)보다 빨라 보통 끊김이 없다 — 서버가 먼저 끝나면 그 사이 사이트 주소가 빈 404 다.
4. 확인: `curl -sI https://seedbook.boogie.ing/ | grep -i content-security-policy`, `curl -s https://seedbook.boogie.ing/_site/version.json`, `/terms`, `/api/health`.

### 롤백

- 사이트만 이전 릴리스로 (빠름, 사용자 승인 뒤): `bash /srv/seedbook-site/deploy-site.sh rollback` (바로 이전 릴리스) 또는 `… rollback <releases 의 이름>`. 다음 사이트 배포가 다시 최신으로 바꾼다.
- 이전 커밋의 사이트를 다시 올리기: `gh workflow run deploy-site.yml --ref <브랜치·태그>`.
- **이 구조 자체를 되돌리기** (Caddy 가 사이트를 주기 전으로): 서버 이미지를 이 PR 전 sha 로 (`flock .deploy.lock bash deploy.sh <이전 sha>`, 그 이미지가 사이트를 담고 있다) → 운영 Caddyfile 을 백업(`*.bak-…-pre-site`)으로 되돌리고 reload. Caddy 만 되돌리면 지금 서버는 사이트를 주지 않으니 순서를 지킨다. `/srv/seedbook-site` 는 남겨 둬도 된다.

## 배포 중 끊김 (Caddy)

`up` 은 옛 컨테이너를 멈춘 뒤 새 컨테이너를 띄운다. 그 사이 `127.0.0.1:3001` 이 닫혀 Caddy 가 502 를 낸다.

| 상황                  | 닫힌 시간 (로컬 재현, 직접 연결)                                    |
| --------------------- | ------------------------------------------------------------------- |
| 보통 배포             | 0.2초 안팎                                                          |
| 새 이미지가 죽어 롤백 | 1초 안팎                                                            |
| 스케줄러 작업 중 배포 | stop grace 10초까지 (작업은 새 컨테이너가 `job_run` 으로 이어 돈다) |

`deploy/caddy/seedbook.caddy` 의 `lb_try_duration 10s` 를 두면 그동안 Caddy 가 요청을 붙잡고 다시 연결한다 — 로컬 재현(Caddy 2.11.9, 운영과 같은 버전)에서 GET 은 보통 배포·롤백 모두 502 0건(최대 1.3초 지연), 설정 없이는 두 번 모두 502. 옛 서버가 내려가는 순간에 연결된 POST 는 다시 보내지 않아(중복 처리 방지) 502 를 받을 수 있다.

10초는 교체 구간을 넉넉히 덮으면서, 서버가 정말 죽었을 때 요청이 오래 매달리지 않게 고른 값이다 (처음 예시는 30초). 장 마감 작업 중 배포(stop grace 10초까지)는 끝부분 요청이 502 일 수 있다.

운영 반영 기록: 2026-12-01 `lb_try_duration 10s`·`lb_try_interval 250ms` (백업 `/etc/caddy/Caddyfile.bak-20261201-141328-pre-lb-try`).

### Caddy 반영 (사용자 승인 뒤, 손으로)

1. `ssh oracle` 후 백업: `sudo cp /etc/caddy/Caddyfile /etc/caddy/Caddyfile.bak-$(date +%Y%m%d-%H%M%S)-<무엇 전, 예: pre-site>`
2. `/etc/caddy/Caddyfile` 의 `seedbook.boogie.ing { … }` 블록을 `deploy/caddy/seedbook.caddy` 의 블록으로 바꾼다 (다른 사이트 블록·전역 옵션은 그대로).
3. `caddy validate --config /etc/caddy/Caddyfile` → `sudo systemctl reload caddy` (reload 는 연결을 끊지 않는다).
4. 확인: `curl -sS https://seedbook.boogie.ing/api/health` 200, 사이트를 올린 뒤면 `curl -sI https://seedbook.boogie.ing/` 에 `Content-Security-Policy`. 되돌리기는 백업 파일을 다시 복사하고 reload (사이트 블록을 되돌릴 때는 위 "롤백" 의 순서).

### 더 줄이려면 (지금은 하지 않음)

두 색 web(`web-blue`·`web-green`, 포트 둘, Caddy 업스트림 둘)으로 새 컨테이너가 healthy 가 된 뒤 옛 것을 내리면 POST 까지 끊김이 없다. 배포 스크립트·Caddy 설정이 커지고 겹치는 동안 DB 연결이 두 배(web 10 + 10 > Supabase 15)라 `DB_POOL_MAX` 를 줄여야 한다. 배포 중 API 실패가 눈에 띄면 그때 한다.

## 접근 로그 (Caddy)

`deploy/caddy/seedbook.caddy` 의 `log` 가 seedbook 요청마다 JSON 한 줄을 `/var/log/caddy/seedbook-access.log` 에 남긴다. 개인정보처리방침 1조·3조(요청 기록 30일, IP·로그인 토큰 없음)를 지킨다.

- 남는 것: `ts`·`request.method`·`host`·`uri`(쿼리 값은 `REDACTED`)·`proto`, `status`·`duration`(초)·`size`·`bytes_read`, `user_agent`. 5xx 는 `level: "error"`.
- 지우는 것: `remote_ip`·`remote_port`·`client_ip`, 요청 헤더 전부(Authorization·Cookie·X-Forwarded-For…), 응답 헤더 전부(Set-Cookie·set-auth-token…), `tls`, `user_id`. 쿼리 값을 모두 가리는 이유: 카카오 로그인 콜백(`/api/auth/callback/kakao?code=…&state=…`)에 인가 코드가 실린다.
- 빼는 요청(`log_skip`): `/api/health`·`/api/health/deep`(감시·배포 확인), `/_site/assets/*`(해시 붙은 사이트 번들).
- 이 사이트 요청의 오류는 접근 로그 줄에 합쳐진다(`level: "error"`, 같은 필터). 단 `reverse_proxy` 핸들러 경고("aborting with incomplete response" 등)는 사이트 로거로 오지 않고 전역 로그(`/var/log/caddy/caddy.log`, 90일)로 간다 — 아래 "전역 로그 필터".

### 상한 (디스크 · 기간)

| 로그                                | 상한                                                                            | 최대 크기                                    |
| ----------------------------------- | ------------------------------------------------------------------------------- | -------------------------------------------- |
| Caddy 접근 로그                     | `roll_size 10MiB`·`roll_interval 24h`·`roll_keep 30`·`roll_keep_for 696h`(29일) | 31 × 10MiB = 310MiB (지난 파일은 gzip)       |
| web 컨테이너 (`docker-compose.yml`) | json-file `max-size 10m`·`max-file 5`                                           | 50MiB (배포로 컨테이너를 새로 만들면 비워짐) |
| Caddy 전역 로그 (운영 Caddyfile)    | `roll_size 50MiB`·`roll_keep_for 2160h`, `roll_keep` 기본 10                    | 11 × 50MiB = 550MiB                          |

한 줄이 남는 가장 긴 시간은 `roll_interval` + `roll_keep_for` = 30일 (`caddy-config.test.ts` 가 본다). 하루 요청이 많아 10MiB 를 넘기면 하루에 여러 파일이 생기고 `roll_keep 30` 이 먼저 지운다 — 30일보다 짧게 남을 뿐 넘지 않는다. 지우기는 파일을 돌릴 때(쓰기가 있을 때) 일어난다.

### 4xx · 5xx 세기 (운영, 읽기만)

```bash
ssh oracle
sudo jq -r 'select(.status >= 400 and .status < 500) | "\(.status) \(.request.method) \(.request.uri | sub("\\?.*"; ""))"' /var/log/caddy/seedbook-access.log | sort | uniq -c | sort -rn | head -30
# 지난 파일까지: sudo zcat -f /var/log/caddy/seedbook-access*.log* | jq …
# 5xx·느린 요청: select(.status >= 500) / select(.duration > 1)
```

### 반영 (사용자 승인 뒤, 손으로)

1. 위 "Caddy 반영" 1–3 으로 `seedbook.boogie.ing` 블록을 바꾼다 (`/var/log/caddy` 는 이미 caddy 소유).
2. **전역 로그 필터**: 운영 Caddyfile 맨 위 전역 `log { format filter { fields { … } } }` 에 아래를 더한다. 이 사이트의 프록시 경고가 IP·X-Forwarded-For·User-Agent 를 90일 남기지 않게 한다 (Authorization·Cookie 는 Caddy 가 이미 `REDACTED` 로 쓴다). 전역 로그라 같은 호스트의 다른 사이트(teum 등) 줄에도 적용된다.

   ```caddyfile
   request>remote_ip delete
   request>remote_port delete
   request>client_ip delete
   request>headers delete
   ```

3. 확인: `curl -sS https://seedbook.boogie.ing/api/legal/privacy -o /dev/null` 뒤 `sudo tail -1 /var/log/caddy/seedbook-access.log | jq .` 에 `status`·`duration`·`user_agent` 가 있고 `remote_ip`·`headers` 가 없다.
