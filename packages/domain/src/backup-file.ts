/**
 * 씨드북 백업 파일 `.seedbook` (앱·테스트 공용 순수 코드, WebCrypto·CompressionStream 만 쓴다).
 *
 *   [8바이트 "SEEDBOOK"] [헤더 길이 uint32 BE] [헤더 JSON UTF-8] [본문]
 *
 * 헤더: `{ format, version, compression, encryption, checksum }`.
 * - 본문 = 내용 JSON(UTF-8) → 압축(gzip, 압축을 못 하는 WebView 면 `none`) → (비밀번호를 정했으면) AES-GCM 암호화.
 * - 암호화: PBKDF2-SHA256(비밀번호, salt, 반복 횟수) → AES-256-GCM 키, nonce(iv) 12바이트. salt·iv·반복 횟수는 헤더에
 *   있다. 비밀번호는 어디에도 저장하지 않는다 — 잊으면 열 수 없다. GCM 태그가 틀린 비밀번호를 가린다.
 * - checksum: 저장된 본문 바이트의 SHA-256 (깨진 파일을 비밀번호를 묻기 전에 가린다, 내용의 해시는 남기지 않는다).
 *
 * 내용은 앱이 정한다 (지금은 기기 레코드 백업 `seedbook-backup` JSON, `apps/mobile/src/lib/sync/v2/backup.ts`).
 */

export const BACKUP_FILE_EXTENSION = ".seedbook";
/** 파일 형식 이름 (iOS UTI `ing.boogie.seedbook.backup` 의 MIME). */
export const BACKUP_FILE_MIME = "application/vnd.seedbook.backup";
export const BACKUP_FILE_FORMAT = "seedbook-backup-file";
/** 컨테이너 버전 — 헤더·본문 처리 방식이 바뀌면 올린다 (내용의 스키마 버전과 따로). */
export const BACKUP_FILE_VERSION = 1;

const MAGIC = new TextEncoder().encode("SEEDBOOK");
const HEADER_LENGTH_BYTES = 4;
/** 헤더가 이보다 크면 깨진 파일로 본다. */
const MAX_HEADER_BYTES = 64 * 1024;

/** OWASP 권장(PBKDF2-HMAC-SHA256) 반복 횟수. 폰에서 1초 안팎. */
export const DEFAULT_PBKDF2_ITERATIONS = 600_000;
/** 파일이 적은 반복 횟수 — 이 범위 밖은 깨진(또는 조작된) 파일로 본다. */
const MIN_ITERATIONS = 1_000;
const MAX_ITERATIONS = 10_000_000;
const SALT_BYTES = 16;
const IV_BYTES = 12;

export type BackupCompression = "gzip" | "none";

export interface BackupEncryption {
  cipher: "AES-256-GCM";
  kdf: "PBKDF2-SHA256";
  iterations: number;
  /** base64 */
  salt: string;
  /** base64 */
  iv: string;
}

export interface BackupFileHeader {
  format: typeof BACKUP_FILE_FORMAT;
  version: number;
  compression: BackupCompression;
  encryption: BackupEncryption | null;
  /** `sha256:<hex>` — 저장된 본문 바이트의 해시. */
  checksum: string;
}

export type BackupFileError =
  /** `.seedbook` 파일이 아니다 (시작 바이트가 다르다 — 옛 `.json` 백업 포함). */
  | "not_backup_file"
  /** 파일이 깨졌다 (헤더·체크섬·압축·내용이 맞지 않는다). */
  | "corrupt"
  /** 더 새 앱이 만든 파일이거나, 이 기기가 풀 수 없는 압축이다. */
  | "unsupported"
  /** 잠긴 파일인데 비밀번호를 주지 않았다. */
  | "password_required"
  /** 비밀번호가 틀렸다. */
  | "wrong_password";

export type ReadHeaderResult =
  | { ok: true; header: BackupFileHeader; payload: Uint8Array<ArrayBuffer> }
  | { ok: false; reason: BackupFileError };

export type DecodeResult = { ok: true; content: unknown } | { ok: false; reason: BackupFileError };

export interface EncodeOptions {
  /** 정하면 비밀번호로 잠근다 (빈 문자열은 잠그지 않는다). */
  password?: string | null;
  /** 테스트에서만 줄인다. */
  iterations?: number;
}

/** 내용(JSON 으로 바꿀 수 있는 값) → `.seedbook` 바이트. */
export async function encodeBackupFile(
  content: unknown,
  options: EncodeOptions = {}
): Promise<Uint8Array<ArrayBuffer>> {
  const json = toBytes(new TextEncoder().encode(JSON.stringify(content)));
  const compression: BackupCompression = canCompress() ? "gzip" : "none";
  let payload =
    compression === "gzip" ? await transform(json, new CompressionStream("gzip")) : json;

  let encryption: BackupEncryption | null = null;
  if (options.password) {
    const iterations = options.iterations ?? DEFAULT_PBKDF2_ITERATIONS;
    const salt = randomBytes(SALT_BYTES);
    const iv = randomBytes(IV_BYTES);
    const key = await deriveKey(options.password, salt, iterations);
    payload = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, payload));
    encryption = {
      cipher: "AES-256-GCM",
      kdf: "PBKDF2-SHA256",
      iterations,
      salt: toBase64(salt),
      iv: toBase64(iv),
    };
  }

  const header: BackupFileHeader = {
    format: BACKUP_FILE_FORMAT,
    version: BACKUP_FILE_VERSION,
    compression,
    encryption,
    checksum: await checksumOf(payload),
  };
  const headerBytes = new TextEncoder().encode(JSON.stringify(header));
  const out = new Uint8Array(
    MAGIC.length + HEADER_LENGTH_BYTES + headerBytes.length + payload.length
  );
  out.set(MAGIC, 0);
  new DataView(out.buffer).setUint32(MAGIC.length, headerBytes.length);
  out.set(headerBytes, MAGIC.length + HEADER_LENGTH_BYTES);
  out.set(payload, MAGIC.length + HEADER_LENGTH_BYTES + headerBytes.length);
  return out;
}

/** 헤더만 읽는다 — 잠긴 파일인지 보고 비밀번호를 물을 때. 체크섬은 `decodeBackupFile` 이 본다. */
export function readBackupFileHeader(bytes: Uint8Array): ReadHeaderResult {
  if (bytes.length < MAGIC.length || MAGIC.some((b, i) => bytes[i] !== b)) {
    return { ok: false, reason: "not_backup_file" };
  }
  const start = MAGIC.length + HEADER_LENGTH_BYTES;
  if (bytes.length < start) return { ok: false, reason: "corrupt" };
  const length = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(
    MAGIC.length
  );
  if (length > MAX_HEADER_BYTES || bytes.length < start + length) {
    return { ok: false, reason: "corrupt" };
  }
  let raw: unknown;
  try {
    raw = JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(start, start + length))
    );
  } catch {
    return { ok: false, reason: "corrupt" };
  }
  if (!isObject(raw) || raw.format !== BACKUP_FILE_FORMAT) return { ok: false, reason: "corrupt" };
  if (typeof raw.version !== "number" || !Number.isSafeInteger(raw.version) || raw.version < 1) {
    return { ok: false, reason: "corrupt" };
  }
  if (raw.version > BACKUP_FILE_VERSION) return { ok: false, reason: "unsupported" };
  if (raw.compression !== "gzip" && raw.compression !== "none") {
    return { ok: false, reason: "unsupported" };
  }
  if (typeof raw.checksum !== "string" || !/^sha256:[0-9a-f]{64}$/.test(raw.checksum)) {
    return { ok: false, reason: "corrupt" };
  }
  const encryption = raw.encryption === null ? null : parseEncryption(raw.encryption);
  if (encryption === undefined) return { ok: false, reason: "corrupt" };
  return {
    ok: true,
    header: {
      format: BACKUP_FILE_FORMAT,
      version: raw.version,
      compression: raw.compression,
      encryption,
      checksum: raw.checksum,
    },
    payload: toBytes(bytes.subarray(start + length)),
  };
}

/** `.seedbook` 바이트 → 내용. 잠긴 파일은 `password` 가 있어야 한다. */
export async function decodeBackupFile(
  bytes: Uint8Array,
  password: string | null = null
): Promise<DecodeResult> {
  const read = readBackupFileHeader(bytes);
  if (!read.ok) return read;
  const { header } = read;
  let payload = read.payload;
  if ((await checksumOf(payload)) !== header.checksum) return { ok: false, reason: "corrupt" };

  if (header.encryption) {
    if (!password) return { ok: false, reason: "password_required" };
    const { salt, iv, iterations } = header.encryption;
    const key = await deriveKey(password, fromBase64(salt), iterations);
    try {
      payload = new Uint8Array(
        await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromBase64(iv) }, key, payload)
      );
    } catch {
      // 체크섬이 맞았으니 본문은 그대로다 — 태그가 틀린 것은 비밀번호가 다르기 때문이다.
      return { ok: false, reason: "wrong_password" };
    }
  }

  if (header.compression === "gzip") {
    if (!canDecompress()) return { ok: false, reason: "unsupported" };
    try {
      payload = await transform(payload, new DecompressionStream("gzip"));
    } catch {
      return { ok: false, reason: "corrupt" };
    }
  }
  try {
    return {
      ok: true,
      content: JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(payload)),
    };
  } catch {
    return { ok: false, reason: "corrupt" };
  }
}

/** 내보내기 파일 이름 — `씨드북-백업-YYYY-MM-DD.seedbook` (날짜는 기기 시간대의 날짜). */
export function backupFileName(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  // copy-ignore: 파일 이름 — 사용자가 파일 앱에서 보는 이름이지만 문구 카탈로그 밖의 고정 형식
  return `씨드북-백업-${date}${BACKUP_FILE_EXTENSION}`;
}

// ─── 내부 ────────────────────────────────────────────────────────────────

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** 헤더의 암호화 정보. 맞지 않으면 undefined. */
function parseEncryption(value: unknown): BackupEncryption | undefined {
  if (!isObject(value)) return undefined;
  const { cipher, kdf, iterations, salt, iv } = value;
  if (cipher !== "AES-256-GCM" || kdf !== "PBKDF2-SHA256") return undefined;
  if (
    typeof iterations !== "number" ||
    !Number.isSafeInteger(iterations) ||
    iterations < MIN_ITERATIONS ||
    iterations > MAX_ITERATIONS
  ) {
    return undefined;
  }
  if (typeof salt !== "string" || typeof iv !== "string") return undefined;
  try {
    if (fromBase64(salt).length !== SALT_BYTES || fromBase64(iv).length !== IV_BYTES) {
      return undefined;
    }
  } catch {
    return undefined;
  }
  return { cipher, kdf, iterations, salt, iv };
}

async function deriveKey(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number) {
  const material = await crypto.subtle.importKey(
    "raw",
    toBytes(new TextEncoder().encode(password.normalize("NFC"))),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

async function checksumOf(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return `sha256:${[...digest].map((b) => b.toString(16).padStart(2, "0")).join("")}`;
}

function canCompress(): boolean {
  return typeof CompressionStream === "function";
}

function canDecompress(): boolean {
  return typeof DecompressionStream === "function";
}

async function transform(
  bytes: Uint8Array<ArrayBuffer>,
  stream: CompressionStream | DecompressionStream
): Promise<Uint8Array<ArrayBuffer>> {
  const output = new Blob([bytes]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(output).arrayBuffer());
}

function randomBytes(length: number): Uint8Array<ArrayBuffer> {
  return crypto.getRandomValues(new Uint8Array(length));
}

/** 새 ArrayBuffer 위의 사본 (WebCrypto 가 받는 모양). */
function toBytes(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  const copy = new Uint8Array(bytes.length);
  copy.set(bytes);
  return copy;
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  const binary = atob(text);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
  return out;
}
