/**
 * RFC 9562 uuidv7 — 앞 48비트가 밀리초 시각이라 나중에 만든 id 가 뒤로 정렬된다. 기기가 오프라인에서 만드는
 * 레코드 id 에 쓴다 (무작위 v4 와 달리 새 행이 서버 기본 키 인덱스 끝에 붙는다). 나머지 74비트는 무작위.
 */
export function uuidv7(now: number = Date.now()): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let ms = Math.max(0, Math.floor(now));
  for (let i = 5; i >= 0; i--) {
    bytes[i] = ms % 256;
    ms = Math.floor(ms / 256);
  }
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x70;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
