---
name: notifications
description: seedbook 알림·푸시 상세 — 알림(알림함 기록)과 푸시(전달)의 구분, 자산 알림(목표 도달·비중 이탈·리밸런싱 할 일, cloud 만, 장 마감 작업 `sendDailyNotifications`·APNs·하루 1건·야간 제외·`driftRepeat`), 운영자 공지(`notice:publish|list|delete`·문구 규칙 검사·`--push`), 기기 토큰 등록(`push_device.kinds`), 알림함 API(`/api/me/notifications?include=notice`·`/read`), 알림 묻는 안내(행동 바로 뒤에 한 번). 알림·푸시·공지·알림함·알림 설정·알림 안내를 고치거나 운영에 공지를 낼 때 쓴다.
---

# 알림 · 푸시 · 공지

루트 `AGENTS.md` "Storage & sync" 의 알림 항목의 자세한 내용이다.

> 경로 앞이 없는 `lib/…`·`features/…`·`components/…` 는 `apps/mobile/src/`, `server/…` 는 `apps/server/src/`, `app/api/…` 는 `apps/server/src/routes/` 아래다 (`apps/mobile/AGENTS.md` "코드 구조").

- **알림** (`@seedbook/domain/notifications`): **알림(알림함 항목)과 푸시(전달 수단)를 나눈다** — 알림은 계정에 남는 기록, 푸시는 그중 일부를 기기로 보내는 것. 알림은 두 가지다.
  - **자산 알림** (목표 도달·비중 이탈·리밸런싱 할 일 남음): **클라우드 저장(cloud 모드) 사용자만**. 서버 스케줄러의 장 마감 작업(`daily-close`)이 평일 오후 계좌 평가 뒤 `sendDailyNotifications` (`packages/database/src/push/`) 로 **모든 cloud 사용자**를 그날 종가로 판단해 알림함 기록(`push_notification_log`, 표 이름은 예전 그대로)을 남기고, 받을 수 있는 기기가 있으면 APNs 로도 보낸다 (권한 거절·Android 라도 알림함에는 있다). 기기 로컬 예약은 없다 (예전 앱이 남긴 예약은 앱이 지운다). 판단은 앱과 같은 규칙으로 **읽기만** 한다 — 목표 도달은 성장 조건, 비중 이탈은 포트폴리오 이격 기준(`@seedbook/domain/plant-goal-check`, 대조 테스트 `test/domain-contract/plant-goal-check.test.ts`). 식물·자산 필드는 쓰지 않고, 이탈 시작일은 서버 표 `drift_notification_state` 에 따로 둔다. 같은 알림은 한 번, 사용자당 하루 1건(푸시는 묶음, 알림함은 하나씩), 21~08시 KST 에는 판단하지 않는다. 설정은 계정에 하나(`notification_setting`, `/api/me/notification-settings` — 종류별 켜기는 알림함·푸시 모두에 적용, 비중 이탈은 벗어난 날 바로 알리고 계속 벗어나면 한 번만·매일·3일마다·7일마다(`driftRepeat`), 포트폴리오별 끄기. 옛 앱이 보내는 `driftDays`·`driftBig` 은 버린다).
  - **공지** (`notice`): 운영자가 내는 알림. 사용자마다 행을 복사하지 않는다 — 표 `notice` 하나와 사용자별 읽음 `notice_read`. 저장 방식과 상관없이 **가입한 뒤 낸** 공지가 모든 사용자의 알림함에 보이고, `--push` 로 내면 공지를 등록한 기기(cloud 모드)에 푸시로도 간다 — **local 모드는 알림함에서만 본다** (끌 수 없다 — 휴대폰 알림 권한으로만, 자산 알림의 하루 1건과 따로 센다). 내기는 운영 명령 `notice:publish --title … --body … [--url https://…] [--push] [--dry-run]` · `notice:list` · `notice:delete <id>` (`apps/server/src/push/notices.ts`, 운영은 `docker compose exec web node apps/server/dist/cli.js …`). 본문은 카탈로그가 아닌 데이터지만 낼 때 문구 규칙(`@seedbook/copy/rules`, 푸시면 `push_` 규칙)으로 검사해 error 면 내지 않는다 (그래서 서버 이미지가 `packages/copy/src` 를 빌드에 담는다). 링크는 https 만 (앱이 브라우저로 연다), 21~08시 KST 푸시는 `--allow-night` 없이는 거절.
  - **기기 등록**: 알림 권한이 있는 **cloud 모드** 네이티브 앱 기기만 토큰을 `push_device.kinds` 와 등록한다 — 늘 `notice`, 켠 자산 알림이 있으면 `goal`·`drift`·`rebalancing` 도 (`pushDeviceKinds`). local 모드 기기는 권한이 있어도 등록하지 않고 등록돼 있던 토큰을 지운다 (저장 위치를 바꾸면 앱이 다시 시작해 `NotificationRunner` 가 지운다). 옛 앱은 `notice` 없이 등록해 공지 푸시를 받지 않는다. 기기 토큰은 세션에 묶어 두고 세션이 끝나면 지워진다. Android 원격 푸시(FCM)는 아직 없다.
  - **알림함**(루트 탭 앱바의 알림 벨 → `/home/notifications`, 톱니바퀴 → 알림 설정)은 local·cloud 모두 보인다: `/api/me/notifications?include=notice` (최근 50개·읽지 않은 수, 자산 알림 + 공지 최신순)·`/read` (`keys` — 공지는 `notice:<id>` — 또는 `all`). `include=notice` 가 없으면(옛 앱) 공지를 빼고 답한다 — 옛 앱은 모르는 종류를 버리는데 읽지 않은 수에 세면 벨만 켜진다. 공지를 누르면 링크를 열고, 공지 푸시를 누르면 알림함이 열린다. 알림을 눌렀을 때 여는 화면은 `features/notifications/utils/notification-links.ts` 한 곳에 둔다.
  - 알림을 묻는 안내는 자산 알림 종류마다 그 알림이 뜻을 갖게 되는 **행동 바로 뒤에** 한 번, cloud 모드에서만 (`features/notifications/utils/notification-asks.ts`: 목표를 정한 뒤·목표 비중을 저장한 뒤·처음 리밸런싱을 시작한 뒤 — store 동작이 `requestNotificationAsk` 로 알린다, "나중에" 는 그 종류만 끈다). 상태로 묻지 않는다 — 이미 목표·비중이 있는 계정이 앱을 열거나 새 기기·동기화로 받았을 때 홈에서 묻지 않는다. local 모드는 알림 권한을 묻지 않는다 (설정 → 알림도 안내와 저장 위치만).
