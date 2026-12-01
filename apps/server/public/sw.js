// 서비스 워커 해제 (kill switch). 2026-12 모바일 웹 종료로 PWA 서비스 워커(serwist)를 없앴다. 예전에 설치된
// PWA·브라우저는 다음 방문 때 이 파일을 새 서비스 워커로 받아, 바로 켜진 뒤 캐시를 지우고 스스로 해제하고
// 열린 창을 다시 연다 — 그 뒤로는 서버가 앱 경로를 소개 페이지로 보낸다 (apps/server/src/web.ts). 지우지 않는다: 아직
// 이 파일을 받지 못한 옛 서비스 워커가 남아 있을 수 있다.
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
      await self.registration.unregister();
      const windows = await self.clients.matchAll({ type: "window" });
      for (const client of windows) client.navigate(client.url);
    })()
  );
});
