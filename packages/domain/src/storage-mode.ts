/**
 * 사용자가 고른 저장소 모드 — `local` (이 기기에만) / `cloud` (서버 동기화). 앱은 기기에(`lib/storage-mode.ts`),
 * 서버는 `user_preference.storageMode` 에 둔다.
 */
export type StorageMode = "local" | "cloud";
