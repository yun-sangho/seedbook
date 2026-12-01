---
name: merge-queue
description: seedbook 머지 큐(`hwt mq`)가 하는 일 상세 — CI·승인 → squash 머지 → 배포 확인(`scripts/check-deploy.mjs`: 배포 워크플로 run·운영 `/api/health` version) → 정리(`hwt rm`·원격 브랜치·`pnpm wt:gc`), `--verify`·`--post-deploy` 항목의 `checking`·`checkTimeout`. 머지 큐 메시지(`[배포 확인 실패]`·`[점검 미완료]` 등)를 받아 무슨 일인지 알아야 할 때, 머지 큐 러너를 돌리거나 배포 확인 스크립트를 고칠 때 쓴다.
---

# 머지 큐

CLAUDE.md "작업 방식" 의 머지 큐 항목이다. 머지 승인·배포 뒤 점검 범위·`hwt rm` 실패 규칙은 CLAUDE.md 에 그대로 있다.

> 경로 앞이 없는 `lib/…`·`features/…`·`components/…` 는 `apps/mobile/src/`, `server/…` 는 `apps/server/src/`, `app/api/…` 는 `apps/server/src/routes/` 아래다 (CLAUDE.md "Architecture").

- **머지 큐** (`.hwt.json` `mergeQueue`, 메인이 `hwt mq run --watch` 로 돌린다): 러너가 CI·승인을 보고 squash 머지 → 배포 확인(`verify`: hwt 가 `node scripts/check-deploy.mjs "$HWT_MQ_SHA"` 를 돌린다 — 머지 커밋의 바뀐 경로로 run 이 생겨야 하는 배포 워크플로(`deploy-web.yml`)를 골라 끝날 때까지 보고, 대기 중 취소된 run 은 이어받은 다음 run 결과를 따른다. run 이 성공하면 운영 `https://seedbook.boogie.ing/api/health` 의 version 이 머지 커밋(또는 그 뒤 main 커밋)인지, 배포할 것이 없으면 사이트 200 만 본다. 실패하면 실패한 job·step 을 작업 세션에 넘긴다) → 정리(`hwt rm -D --kill-agents`, 원격 브랜치 삭제, `gc`: `pnpm wt:gc`) 를 한 건씩 한다. `--verify`·`--post-deploy` 가 있는 항목은 배포 확인 통과 뒤 정리하지 않고 `checking` 으로 두어 작업 세션이 점검하는 동안 큐는 다음 건으로 가고, `checkTimeout`(7200초) 안에 답이 없으면 메인에 `[점검 미완료]` 가 온다. 손으로 머지·배포 확인·정리하지 않는다.
