/**
 * 카탈로그 문장 안의 값 일부를 강조해 그릴 때 쓴다. 문장을 조각 키로 잇지 않고 한 키(`m.<키>`)로 두고,
 * 강조할 매개변수 값을 `markCopyValue` 로 감싸 넘긴 뒤 `splitMarkedCopy` 로 나눈다 — 언어마다 값의 자리가
 * 달라도 강조가 그 값을 따라간다.
 */
const MARK = "\u0001";

/** 강조할 매개변수 값. */
export function markCopyValue(value: string): string {
  return `${MARK}${value.replaceAll(MARK, "")}${MARK}`;
}

/** 표시 문구 → 조각들 (`marked` 는 `markCopyValue` 로 감싼 값). 빈 조각은 뺀다. */
export function splitMarkedCopy(text: string): { text: string; marked: boolean }[] {
  return text
    .split(MARK)
    .map((part, i) => ({ text: part, marked: i % 2 === 1 }))
    .filter((part) => part.text !== "");
}
