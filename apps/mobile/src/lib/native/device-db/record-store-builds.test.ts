import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parsePatch, type RecordDefinition, type SchemaSnapshot } from "@seedbook/domain";
import { SUPPORTED_BUILDS } from "@seedbook/domain/supported-builds";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { sha256Hex } from "./canonical-json";
import { migrateDeviceDatabase } from "./migrations";
import { readRecords, type WriteContext, writeRecords } from "./record-store";
import { createNodeSqliteDriver } from "./testing/node-sqlite-driver";

/**
 * 이 번들과 이미 깔린 스토어 빌드(`SUPPORTED_BUILDS`, 1.0.0(6)·(7))가 같은 기기 SQLite 를 번갈아 읽고 쓸 때
 * (새 번들이 쓴 행을 옛 내장 번들이 읽는 경우, OTA 가 halt·롤백돼 내장 번들로 돌아온 경우) 행이 격리·유실되지 않는지.
 *
 * 이 번들의 버전(`SCHEMA_VERSION`·`MIN_SCHEMA`)은 테스트마다 바꾼다 — 확장만 한 다음 번들(10, 9), 깨는 변경을 한
 * 번들(10, 10).
 */
const versions = vi.hoisted(() => ({ schema: 9, min: 9 }));
vi.mock("@seedbook/domain", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@seedbook/domain")>();
  return {
    ...actual,
    get SCHEMA_VERSION() {
      return versions.schema;
    },
    get MIN_SCHEMA() {
      return versions.min;
    },
  };
});

const ACCOUNT_ID = "a1b2c3d4-0000-4000-8000-000000000001";
const accountFields = {
  accountName: "연금저축",
  accountKind: "pension",
  principal: 1_000_000,
  color: "#00aa00",
  portfolioId: null,
  country: "KR",
};
const newBundle: WriteContext = { writtenBy: "bundle@next" };
const builtIn: WriteContext = { writtenBy: "ios@1.0.0" };

type StoredRow = { data: string; checksum: string; schemaVersion: number };

/**
 * 1.0.0(6)·(7) 내장 번들의 행 읽기 규칙 — 그 커밋의 `record-store.ts` `verifyStoredRow` 에서 옮긴 **고정 사본**이다.
 * 정의는 그 빌드의 출시 스냅샷(`schema-snapshots/v<schemaVersion>.json`)이다. 기기에 남은 빌드는 바뀌지 않으니
 * 이 사본도 고치지 않는다.
 */
function builtInBundleReads(build: (typeof SUPPORTED_BUILDS)[number]) {
  const snapshot = JSON.parse(
    readFileSync(
      join(
        __dirname,
        `../../../../../../packages/domain/schema-snapshots/v${build.schemaVersion}.json`
      ),
      "utf8"
    )
  ) as SchemaSnapshot;
  return async (type: string, row: StoredRow): Promise<"ok" | string> => {
    let data: unknown;
    try {
      data = JSON.parse(row.data);
    } catch {
      return "json";
    }
    if (typeof data !== "object" || data === null || Array.isArray(data)) return "json";
    if ((await sha256Hex(row.data)) !== row.checksum) return "checksum";
    if (Number(row.schemaVersion) > build.schemaVersion) return "schema";
    const record = snapshot.records[type];
    if (record) {
      const fields = Object.fromEntries(
        Object.entries(record.fields).map(([name, spec]) => [name, { spec }])
      );
      const definition = { type, ...record, fields } as unknown as RecordDefinition;
      const { rejected } = parsePatch(definition, data, { op: "create", enums: "open" });
      if (rejected.length > 0) return "invalid";
    }
    return "ok";
  };
}

let driver: ReturnType<typeof createNodeSqliteDriver>;

beforeEach(async () => {
  versions.schema = 9;
  versions.min = 9;
  driver = createNodeSqliteDriver();
  await migrateDeviceDatabase(driver);
});

const putAccount = (
  context: WriteContext,
  fields: Record<string, unknown>,
  extra?: Record<string, unknown>
) => writeRecords(driver, [{ op: "put", type: "account", id: ACCOUNT_ID, fields, extra }], context);

async function accountRow(): Promise<StoredRow> {
  const [row] = await driver.query<StoredRow>(
    "SELECT data, checksum, schemaVersion FROM records WHERE type = 'account' AND id = ?",
    [ACCOUNT_ID]
  );
  if (!row) throw new Error("no account row");
  return row;
}

async function readAccount() {
  const { records, quarantined } = await readRecords(driver, { types: ["account"] });
  return { record: records.find((r) => r.id === ACCOUNT_ID), quarantined };
}

describe.each(
  SUPPORTED_BUILDS.map((build) => [`${build.version}(${build.build})`, build] as const)
)("device rows shared with the built-in bundle of %s", (_label, build) => {
  const reads = builtInBundleReads(build);

  it("reads rows from a next bundle that only extends the schema (SCHEMA_VERSION up, MIN_SCHEMA same)", async () => {
    versions.schema = build.schemaVersion + 1;
    versions.min = build.schemaVersion;

    // 다음 정의가 더한 필드 — 지금 정의에는 없어 정의 밖 값으로 함께 쓴다.
    await putAccount(newBundle, accountFields, { nextField: "새 칸" });

    expect((await accountRow()).schemaVersion).toBe(build.schemaVersion);
    expect(await reads("account", await accountRow())).toBe("ok");
  });

  it("keeps the next bundle's fields when the built-in bundle edits the record after a rollback", async () => {
    versions.schema = build.schemaVersion + 1;
    versions.min = build.schemaVersion;
    await putAccount(newBundle, accountFields, { nextField: "새 칸" });

    // 롤백: 내장 번들은 자기 버전으로 쓴다 (모르는 필드는 패치라 그대로 남는다).
    versions.schema = build.schemaVersion;
    await putAccount(builtIn, { accountName: "ISA" });
    // 다시 새 번들.
    versions.schema = build.schemaVersion + 1;
    const { record, quarantined } = await readAccount();

    expect(quarantined).toEqual([]);
    expect(record?.data).toMatchObject({ accountName: "ISA", nextField: "새 칸" });
  });

  it("reads rows the built-in bundle wrote and leaves them as they are when nothing changed", async () => {
    await putAccount(builtIn, accountFields);
    versions.schema = build.schemaVersion + 1;

    const { record, quarantined } = await readAccount();
    const outcome = await putAccount(newBundle, accountFields);

    expect(quarantined).toEqual([]);
    expect(record?.data).toEqual(accountFields);
    expect(outcome.unchanged).toBe(1);
  });

  it("still isolates rows from a bundle with a breaking change (MIN_SCHEMA up)", async () => {
    versions.schema = build.schemaVersion + 1;
    versions.min = build.schemaVersion + 1;

    await putAccount(newBundle, accountFields);

    expect(await reads("account", await accountRow())).toBe("schema");
  });
});

describe("rows from an older bundle", () => {
  it("are retagged with MIN_SCHEMA on the next real write", async () => {
    await putAccount(builtIn, accountFields);
    await driver.batch([{ sql: "UPDATE records SET schemaVersion = 5" }]);

    const outcome = await putAccount(newBundle, accountFields);

    expect(outcome.written).toBe(1);
    expect((await accountRow()).schemaVersion).toBe(9);
  });
});
