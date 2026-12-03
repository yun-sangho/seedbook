/**
 * 응답 모양 검사 — 옛 앱이 읽는 키와 타입만 적는다. 적지 않은 키는 보지 않는다 (서버가 키를 더하는 것은 확장이다).
 * `mismatches(value, shape)` 가 어긋난 곳을 `$.a.b[0]: 기대 … 실제 …` 로 돌려준다.
 */
export type Shape = (value: unknown, path: string) => string[];

const describe = (value: unknown) =>
  value === null ? "null" : Array.isArray(value) ? "array" : typeof value;

const expectType =
  (name: string, ok: (value: unknown) => boolean): Shape =>
  (value, path) =>
    ok(value) ? [] : [`${path}: 기대 ${name}, 실제 ${describe(value)} ${JSON.stringify(value)}`];

export const str = expectType("string", (v) => typeof v === "string");
export const bool = expectType("boolean", (v) => typeof v === "boolean");
export const num = expectType("number", (v) => typeof v === "number" && Number.isFinite(v));
export const int = expectType("safe integer", (v) => Number.isSafeInteger(v));
export const isNull = expectType("null", (v) => v === null);
/** `YYYY-MM-DD` */
export const date = expectType(
  "YYYY-MM-DD",
  (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)
);
/** `major.minor.patch` — 1.0.0 의 `parseAppConfig` 가 받는 모양. */
export const semver = expectType(
  "major.minor.patch",
  (v) => typeof v === "string" && /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(v)
);
export const literal = (...values: readonly unknown[]): Shape =>
  expectType(values.map((v) => JSON.stringify(v)).join(" | "), (v) => values.includes(v));

export const nullable =
  (shape: Shape): Shape =>
  (value, path) =>
    value === null ? [] : shape(value, path);

export const arrayOf =
  (item: Shape, { min = 0 }: { min?: number } = {}): Shape =>
  (value, path) => {
    if (!Array.isArray(value)) return expectType("array", () => false)(value, path);
    if (value.length < min) return [`${path}: 기대 원소 ${min}개 이상, 실제 ${value.length}개`];
    return value.flatMap((element, index) => item(element, `${path}[${index}]`));
  };

export const obj =
  (fields: Record<string, Shape>): Shape =>
  (value, path) => {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      return expectType("object", () => false)(value, path);
    }
    const record = value as Record<string, unknown>;
    return Object.entries(fields).flatMap(([key, shape]) => shape(record[key], `${path}.${key}`));
  };

/** 값이 모두 `item` 인 객체 (키는 자유). */
export const recordOf =
  (item: Shape): Shape =>
  (value, path) => {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      return expectType("object", () => false)(value, path);
    }
    return Object.entries(value).flatMap(([key, v]) => item(v, `${path}.${key}`));
  };

export function mismatches(value: unknown, shape: Shape): string[] {
  return shape(value, "$");
}
