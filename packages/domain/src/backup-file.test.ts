import { describe, expect, it } from "vitest";
import {
  BACKUP_FILE_VERSION,
  backupFileName,
  decodeBackupFile,
  encodeBackupFile,
  readBackupFileHeader,
} from "./backup-file";

const CONTENT = {
  format: "seedbook-backup",
  schemaVersion: 6,
  exportedAt: "2026-12-02T00:00:00.000Z",
  accountTag: "tag",
  records: [{ type: "account", id: "a", parentId: null, sortKey: "a0", fields: { name: "적금" } }],
};
/** 테스트는 반복 횟수를 줄인다 (실제 파일은 `DEFAULT_PBKDF2_ITERATIONS`). */
const FAST = { iterations: 1_000 };

/** 헤더 JSON 을 고쳐 다시 묶는다. */
function withHeader(bytes: Uint8Array, edit: (header: Record<string, unknown>) => void) {
  const length = new DataView(bytes.buffer, bytes.byteOffset).getUint32(8);
  const header = JSON.parse(new TextDecoder().decode(bytes.subarray(12, 12 + length)));
  edit(header);
  const headerBytes = new TextEncoder().encode(JSON.stringify(header));
  const payload = bytes.subarray(12 + length);
  const out = new Uint8Array(12 + headerBytes.length + payload.length);
  out.set(bytes.subarray(0, 8));
  new DataView(out.buffer).setUint32(8, headerBytes.length);
  out.set(headerBytes, 12);
  out.set(payload, 12 + headerBytes.length);
  return out;
}

describe("seedbook backup file", () => {
  it("reads back what it wrote", async () => {
    const bytes = await encodeBackupFile(CONTENT);

    expect(await decodeBackupFile(bytes)).toEqual({ ok: true, content: CONTENT });
  });

  it("starts with the SEEDBOOK mark and a gzip, unlocked header", async () => {
    const bytes = await encodeBackupFile(CONTENT);

    expect(new TextDecoder().decode(bytes.subarray(0, 8))).toBe("SEEDBOOK");
    const read = readBackupFileHeader(bytes);
    expect(read.ok && read.header).toMatchObject({
      format: "seedbook-backup-file",
      version: BACKUP_FILE_VERSION,
      compression: "gzip",
      encryption: null,
    });
  });

  it("compresses the content", async () => {
    const big = { ...CONTENT, records: Array.from({ length: 200 }, () => CONTENT.records[0]) };

    const bytes = await encodeBackupFile(big);

    expect(bytes.length).toBeLessThan(JSON.stringify(big).length / 5);
  });

  it("opens a locked file with the right password", async () => {
    const bytes = await encodeBackupFile(CONTENT, { password: "비밀 번호!", ...FAST });

    expect(await decodeBackupFile(bytes, "비밀 번호!")).toEqual({ ok: true, content: CONTENT });
  });

  it("keeps the salt, nonce and iterations of a locked file in its header, not the content", async () => {
    const bytes = await encodeBackupFile(CONTENT, { password: "pw", ...FAST });

    const read = readBackupFileHeader(bytes);
    expect(read.ok && read.header.encryption).toMatchObject({
      cipher: "AES-256-GCM",
      kdf: "PBKDF2-SHA256",
      iterations: 1_000,
    });
    expect(new TextDecoder().decode(bytes)).not.toContain("적금");
  });

  it("asks for a password before opening a locked file", async () => {
    const bytes = await encodeBackupFile(CONTENT, { password: "pw", ...FAST });

    expect(await decodeBackupFile(bytes)).toEqual({ ok: false, reason: "password_required" });
  });

  it("tells a wrong password apart from a broken file", async () => {
    const bytes = await encodeBackupFile(CONTENT, { password: "pw", ...FAST });

    expect(await decodeBackupFile(bytes, "wrong")).toEqual({
      ok: false,
      reason: "wrong_password",
    });
  });

  it("does not lock a file when the password is empty", async () => {
    const bytes = await encodeBackupFile(CONTENT, { password: "" });

    expect(await decodeBackupFile(bytes)).toEqual({ ok: true, content: CONTENT });
  });

  it("rejects a file whose content was damaged", async () => {
    const bytes = await encodeBackupFile(CONTENT);
    bytes[bytes.length - 3] = (bytes[bytes.length - 3] ?? 0) ^ 0xff;

    expect(await decodeBackupFile(bytes)).toEqual({ ok: false, reason: "corrupt" });
  });

  it("rejects a damaged locked file as broken, not as a wrong password", async () => {
    const bytes = await encodeBackupFile(CONTENT, { password: "pw", ...FAST });
    bytes[bytes.length - 3] = (bytes[bytes.length - 3] ?? 0) ^ 0xff;

    expect(await decodeBackupFile(bytes, "pw")).toEqual({ ok: false, reason: "corrupt" });
  });

  it("rejects a cut-off file", async () => {
    const bytes = await encodeBackupFile(CONTENT);

    expect(await decodeBackupFile(bytes.subarray(0, 20))).toEqual({
      ok: false,
      reason: "corrupt",
    });
  });

  it("rejects a header that is not JSON", async () => {
    const bytes = await encodeBackupFile(CONTENT);
    bytes[12] = 0x7b + 1;

    expect(await decodeBackupFile(bytes)).toEqual({ ok: false, reason: "corrupt" });
  });

  it("rejects a header with an out-of-range iteration count", async () => {
    const bytes = await encodeBackupFile(CONTENT, { password: "pw", ...FAST });
    const tampered = withHeader(bytes, (h) => {
      (h.encryption as Record<string, unknown>).iterations = 1;
    });

    expect(await decodeBackupFile(tampered, "pw")).toEqual({ ok: false, reason: "corrupt" });
  });

  it("refuses a file from a newer container version", async () => {
    const bytes = withHeader(await encodeBackupFile(CONTENT), (h) => {
      h.version = BACKUP_FILE_VERSION + 1;
    });

    expect(await decodeBackupFile(bytes)).toEqual({ ok: false, reason: "unsupported" });
  });

  it("says an old .json backup is not a .seedbook file", async () => {
    const json = new TextEncoder().encode(JSON.stringify(CONTENT));

    expect(await decodeBackupFile(json)).toEqual({ ok: false, reason: "not_backup_file" });
  });

  it("says an empty file is not a .seedbook file", async () => {
    expect(await decodeBackupFile(new Uint8Array())).toEqual({
      ok: false,
      reason: "not_backup_file",
    });
  });

  it("reads a file written without compression", async () => {
    const original = globalThis.CompressionStream;
    // iOS 16.4 전 WebView 처럼 CompressionStream 이 없다.
    Reflect.deleteProperty(globalThis, "CompressionStream");
    let bytes: Uint8Array;
    try {
      bytes = await encodeBackupFile(CONTENT);
    } finally {
      globalThis.CompressionStream = original;
    }

    const read = readBackupFileHeader(bytes);
    expect(read.ok && read.header.compression).toBe("none");
    expect(await decodeBackupFile(bytes)).toEqual({ ok: true, content: CONTENT });
  });
});

describe("backupFileName", () => {
  it("names the file after the local export date with the .seedbook extension", () => {
    expect(backupFileName(new Date(2026, 11, 2, 23, 30))).toBe("씨드북-백업-2026-12-02.seedbook");
  });
});
