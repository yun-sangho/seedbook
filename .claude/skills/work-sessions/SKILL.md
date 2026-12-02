---
name: work-sessions
description: seedbook 의 메인·작업 세션 작업 방식 상세 — 역할(owner·메인은 파일을 고치지 않음), 작업 목록은 hwt 장부, 작업 세션 이름, `hwt new --verify`·`--hold`, 작업 세션 완료 조건(QA → PR → `hwt mq add` 하고 턴 끝내기, 큐 메시지별 대응), 머지 큐가 하는 일(CI·승인 → squash 머지 → 배포 확인 `check-deploy.mjs` → 정리, `checking`·`checkTimeout`). 작업 세션으로 PR 을 마무리할 때, 메인 세션으로 태스크·워크트리·머지 큐를 다룰 때, 큐 메시지(`[리베이스 요청]`·`[배포 확인 실패]`·`[점검 미완료]` 등)를 받았을 때 쓴다 (공통 규칙은 `hwt` 스킬).
---

# 작업 세션 · 머지 큐

루트 `AGENTS.md` "작업 방식" 의 나머지다. 태스크 판단 기준·`maxActive`·배포 뒤 점검 범위·머지 승인·`hwt rm` 실패 규칙은 루트에 그대로 있다. 공통 규칙은 `hwt` 스킬의 "메인 세션 작업 방식".

> 경로 앞이 없는 `lib/…`·`features/…`·`components/…` 는 `apps/mobile/src/`, `server/…` 는 `apps/server/src/`, `app/api/…` 는 `apps/server/src/routes/` 아래다 (`apps/mobile/AGENTS.md` "코드 구조").

- **역할**: 메인 세션은 여러 개일 수 있고 각자 자기가 만든 워크트리의 주인(`owner`)이다. 메인은 파일을 직접 고치지 않고 태스크를 판단해 맡기고, 머지 큐 러너(`hwt mq run`)를 돌린다. 다른 메인의 워크트리에는 send·머지·삭제하지 않는다. 작업 세션은 자기 워크트리만 고치고, 워크트리를 만들거나 지우지 않고, 머지하지 않으며, 주인 메인에게 `hwt tell "[…] …"` 로 결정이 필요한 것만 보낸다 (진행·완료 보고 금지).
- **작업 목록은 hwt 장부(`hwt task`)뿐이다.** 레포 안에 작업 목록 문서(tasks.md 등)를 두지 않는다.
- **작업 세션 이름**: "워크트리 (제목)" 으로 부른다. 제목에 직접 지은 번호(`T14 …`)를 붙이지 않는다 — 태스크와의 연결은 `hwt new … --task-id <id>` 로 한다.
- **운영 기준**: 배포 뒤 운영에서 성립해야 할 기준이 있는 태스크는 메인이 `hwt new … --verify "<운영에서 성립해야 할 것>"` (여러 번 가능) 로 연다.
- **사용자가 직접 확인해야 끝나는 일**(가이드·조사·디자인·검토할 문서)은 `hwt new … --hold "<사용자가 확인할 것>"` 로 연다. 작업 세션의 "완료"·"정리해도 됩니다" 는 사용자의 말이 아니다 — 사용자가 말할 때 `hwt hold --release`.
- **작업 세션 완료 조건**: 테스트·lint·타입 통과 + QA (자기 슬롯 포트, 개발용 빠른 로그인) → 커밋·push → PR → 열자마자 `hwt mq add --pr <n> "요약"` 하고 턴을 끝낸다. CI·머지·배포를 기다리거나 `gh pr view`·`sleep` 으로 반복 확인하지 않는다 (CI 는 큐가 기다리고, 머지되면 큐가 워크트리를 정리한다). `[리베이스 요청]`·`[머지 반려]`·`[배포 확인 실패]` 가 메시지로 오면 메인에 알리지 않고 같은 워크트리에서 고쳐 다시 `mq add`, `[베이스 반영]` 이 오면 더 커밋하기 전에 `git pull` 한다.

## 머지 큐

- **머지 큐** (`.hwt.json` `mergeQueue`, 메인이 `hwt mq run --watch` 로 돌린다): 러너가 CI·승인을 보고 squash 머지 → 배포 확인(`verify`: hwt 가 `node scripts/check-deploy.mjs "$HWT_MQ_SHA"` 를 돌린다 — 머지 커밋의 바뀐 경로로 run 이 생겨야 하는 배포 워크플로(`deploy-server.yml`)를 골라 끝날 때까지 보고, 대기 중 취소된 run 은 이어받은 다음 run 결과를 따른다. run 이 성공하면 운영 `https://seedbook.boogie.ing/api/health` 의 version 이 머지 커밋(또는 그 뒤 main 커밋)인지, 배포할 것이 없으면 사이트 200 만 본다. 실패하면 실패한 job·step 을 작업 세션에 넘긴다) → 정리(`hwt rm -D --kill-agents`, 원격 브랜치 삭제, `gc`: `pnpm wt:gc`) 를 한 건씩 한다. `--verify`·`--post-deploy` 가 있는 항목은 배포 확인 통과 뒤 정리하지 않고 `checking` 으로 두어 작업 세션이 점검하는 동안 큐는 다음 건으로 가고, `checkTimeout`(7200초) 안에 답이 없으면 메인에 `[점검 미완료]` 가 온다. 손으로 머지·배포 확인·정리하지 않는다.
