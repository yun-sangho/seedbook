import { type CopyPart, parseCopy } from "@seedbook/domain/copy-runtime";

/**
 * 앱 화면에 보이는 글자로 카탈로그 문구 찾기. 앱은 `{name}`·`{n, plural, …}` 자리를 값으로 채워 그리므로, 화면에서
 * 복사한 글자는 문구 원문과 다르다. 문구를 "글자 + 아무 값(채운 자리)" 의 줄로 펼치고, 찾는 말이 그 줄 어딘가에
 * 들어맞는지 본다 (중간부터·중간까지도). 공백·줄바꿈과 대소문자는 보지 않는다.
 *
 * 채운 값만으로 맞는 것은 맞지 않은 것으로 본다 — 찾는 말의 절반 이상은 문구의 글자여야 한다 (`{name}` 이 있는 문구가
 * 아무 말에나 걸리지 않게).
 */

const ANY = null;
type Token = string | typeof ANY;

/** select·plural 의 가지를 펼친 줄이 이보다 많으면 앞의 것만 본다. */
const MAX_LINES = 64;

const SPACE = /\s+/g;

function normalize(text: string): string {
  return text.replace(SPACE, "").toLowerCase();
}

function expand(parts: readonly CopyPart[]): Token[][] {
  let lines: Token[][] = [[]];
  for (const part of parts) {
    if (typeof part === "string") {
      const chars = [...normalize(part)];
      lines = lines.map((line) => [...line, ...chars]);
    } else if (part.type === "value" || part.type === "pound") {
      lines = lines.map((line) => (line.at(-1) === ANY ? line : [...line, ANY]));
    } else {
      const branches = Object.values(part.options).flatMap(expand);
      lines = lines.flatMap((line) => branches.map((branch) => [...line, ...branch]));
      lines = lines.slice(0, MAX_LINES);
    }
  }
  return lines;
}

const linesCache = new Map<string, Token[][]>();

function linesOf(template: string): Token[][] {
  const cached = linesCache.get(template);
  if (cached) return cached;
  let lines: Token[][];
  try {
    lines = expand(parseCopy(template));
  } catch {
    lines = [];
  }
  linesCache.set(template, lines);
  return lines;
}

/** 찾는 말이 이 줄의 어딘가(중간부터 중간까지)에 들어맞을 때, 문구 글자로 맞춘 글자 수의 최댓값. 안 맞으면 -1. */
function bestLiteralMatch(line: readonly Token[], query: readonly string[]): number {
  // 줄의 자리 → 거기까지 맞춘 문구 글자 수 (가장 큰 것). 어느 자리에서든 시작할 수 있다.
  let states = new Map<number, number>();
  for (let position = 0; position < line.length; position += 1) states.set(position, 0);
  for (const char of query) {
    const next = new Map<number, number>();
    const keep = (position: number, literal: number) => {
      if (position > line.length) return;
      if ((next.get(position) ?? -1) < literal) next.set(position, literal);
    };
    for (const [position, literal] of states) {
      const token = line[position];
      if (token === ANY) {
        // 채운 값이 이 글자를 먹고 계속 이어지거나, 여기서 끝나 다음 글자와 맞는다.
        keep(position, literal);
        if (line[position + 1] === char) keep(position + 2, literal + 1);
      } else if (token === char) {
        keep(position + 1, literal + 1);
      }
    }
    if (next.size === 0) return -1;
    states = next;
  }
  return Math.max(...states.values());
}

export function matchesVisibleText(template: string, query: string): boolean {
  const chars = [...normalize(query)];
  if (chars.length === 0) return true;
  return linesOf(template).some((line) => {
    const literal = bestLiteralMatch(line, chars);
    return literal > 0 && literal * 2 >= chars.length;
  });
}
