/**
 * 문구 — 화면 코드는 여기서 `m` 을 가져다 `m.<키>(매개변수)` 로 쓴다. 키·처음 문구는
 * `packages/copy/messages/ko.json`, 지금 문구(서버)와 언어는 `copy-runtime.ts`.
 */
export { type CopyKey, m } from "@seedbook/domain/copy.generated";
export {
  BASE_COPY_LOCALE,
  bundledCopy,
  type CopyOptions,
  type CopyTexts,
  type CopyValue,
  checkCopyEdit,
  checkCopyText,
  clearCopyPreview,
  copyText,
  getCopyLocale,
  getCopyVersion,
  setCopyLocale,
  setCopyPreview,
  setLiveCopy,
  subscribeCopy,
  trackCopyRenders,
} from "@seedbook/domain/copy-runtime";
