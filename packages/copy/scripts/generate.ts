import { relative } from "node:path";
import { buildOutputs, REPO_ROOT, writeGeneratedFiles } from "./catalog";

/** 카탈로그 → 생성 파일 (`catalog.ts`). 지운 언어의 생성 파일도 지운다. */
writeGeneratedFiles();
console.log([...buildOutputs().keys()].map((path) => relative(REPO_ROOT, path)).join("\n"));
