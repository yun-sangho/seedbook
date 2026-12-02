import fs from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

/**
 * 코드 위치(`파일:줄`) → 그 문구가 보이는 앱 화면. 검수 앱이 "어느 화면 문구인지" 보여 줄 때 쓴다.
 *
 * 손으로 쓴 표 없이 코드에서 찾는다: 그 줄을 품은 맨 위 선언(함수·상수)에서 시작해, 같은 파일에서 그것을 부르는
 * 선언과 다른 파일의 import 를 거슬러 올라가 스택 화면(`activities.tsx` 의 `<이름>Activity`)에 닿으면 그 화면이다.
 * 화면 주소는 `stackflow.ts` 의 `route.path`, 하단 탭 화면은 `TAB_SCREENS` 의 키(`/settings` 등)다.
 * 공용 로직(`packages/domain/src`)은 앱이 가져다 쓰면 앱 코드처럼 거슬러 올라가고, 앱 화면에 닿지 않으면 "공용" 이다.
 * 그 밖의 앱 밖(서버·소개 사이트)은 경로로 이름만 붙인다. 정규식으로 읽는 근사치라 맨 위 선언 단위로만 가른다.
 */

export interface AppPage {
  /** 화면 id (`DataBackup`, 하단 탭은 `Tabs:settings`, 모든 탭은 `Tabs`, 앱 밖은 `server` 등). */
  id: string;
  /** 앱 주소 (`/settings/data`). 앱 밖이면 null. */
  path: string | null;
  /** 화면 이름 (제목 문구가 있으면 그 문구). */
  title: string;
}

export interface ScreenPaths {
  /** 앱 소스 (레포 기준). */
  appSrc: string;
  /** 앱·서버 공용 소스 (`@seedbook/domain`, 레포 기준). */
  domainSrc: string;
  activities: string;
  stackflow: string;
  screens: string;
  /** 앱 시작점 — 스택 밖에서 그리는 게이트(업데이트·로그인 화면 등)가 여기에 닿는다. */
  entry: string;
}

export const APP_SCREEN_PATHS: ScreenPaths = {
  appSrc: "apps/mobile/src",
  domainSrc: "packages/domain/src",
  activities: "apps/mobile/src/app/_stack/activities.tsx",
  stackflow: "apps/mobile/src/app/_stack/stackflow.ts",
  screens: "apps/mobile/src/app/_stack/screens.tsx",
  entry: "apps/mobile/src/main.tsx",
};

/** 스택 화면이 아니라 앱 시작점(`main.tsx`)이 그리는 것 — 업데이트·로그인·잠금 화면, 로그인 뒤 안내. */
const APP_GATE_PAGE: AppPage = {
  id: "AppGate",
  path: null,
  title: "앱 시작 (업데이트·로그인 화면)",
};

const SITE_PAGE: AppPage = { id: "site", path: "/", title: "소개 사이트" };
const SERVER_PAGE: AppPage = { id: "server", path: null, title: "서버 (API 응답)" };
const SHARED_PAGE: AppPage = { id: "shared", path: null, title: "공용 (서버·앱, 푸시 포함)" };

/** 앱 밖 — 경로 앞부분 → 이름. 먼저 맞는 것을 쓴다. */
const OUTSIDE_APP: readonly { prefix: string; page: AppPage }[] = [
  { prefix: "apps/site/", page: SITE_PAGE },
  { prefix: "apps/server/", page: SERVER_PAGE },
  { prefix: "packages/domain/", page: SHARED_PAGE },
];

interface Decl {
  name: string;
  exported: boolean;
  /** `export default` — 가져오는 쪽은 `default` 로 찾는다. */
  isDefault: boolean;
  /** 0 부터, 끝 줄 포함. */
  start: number;
  end: number;
}

interface Imported {
  file: string;
  name: string;
}

interface SourceFile {
  path: string;
  lines: string[];
  decls: Decl[];
  /** 지역 이름 → 가져온 곳. */
  imports: Map<string, Imported>;
}

const DECL =
  /^(?:export\s+)?(?:default\s+)?(?:declare\s+)?(?:async\s+)?(?:function\*?|const|let|var|class|interface|type|enum)\s+([A-Za-z_$][\w$]*)/;
const IMPORT =
  /import\s+(?:type\s+)?(?:([A-Za-z_$][\w$]*)\s*,?\s*)?(?:\{([^}]*)\})?\s*from\s*["']([^"']+)["']/g;
/** 늦게 불러오기 (`lazy(() => import("./x"))`) — 그 모듈의 default 를 쓴다. */
const DYNAMIC_IMPORT = /\bimport\(\s*(["'])([^"']+)\1\s*\)/g;
const SOURCE = /\.(ts|tsx)$/;
const SKIPPED = /\.test\.tsx?$|\.generated\.ts$/;

function stripComments(text: string): string {
  return text.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
}

function wordRe(name: string): RegExp {
  return new RegExp(`(?<![\\w$])${name.replace(/[$.]/g, "\\$&")}(?![\\w$])`);
}

export function createScreenResolver(repoRoot: string, paths: ScreenPaths = APP_SCREEN_PATHS) {
  const appRoot = join(repoRoot, paths.appSrc);
  const domainRoot = join(repoRoot, paths.domainSrc);
  const files = new Map<string, SourceFile>();

  const resolveSpecifier = (from: string, specifier: string): string | null => {
    let base: string;
    if (specifier.startsWith("@mobile/")) base = join(appRoot, specifier.slice("@mobile/".length));
    else if (specifier === "@seedbook/domain") base = join(domainRoot, "index");
    else if (specifier.startsWith("@seedbook/domain/"))
      base = join(domainRoot, specifier.slice("@seedbook/domain/".length));
    else if (specifier.startsWith(".")) base = resolve(dirname(from), specifier);
    else return null;
    for (const suffix of ["", ".tsx", ".ts", "/index.tsx", "/index.ts"]) {
      const candidate = base + suffix;
      if (SOURCE.test(candidate) && fs.existsSync(candidate)) return candidate;
    }
    return null;
  };

  const parse = (path: string): SourceFile => {
    const text = fs.readFileSync(path, "utf8");
    const lines = text.split("\n");
    const decls: Decl[] = [];
    lines.forEach((line, i) => {
      const match = line.match(DECL);
      if (!match?.[1]) return;
      const previous = decls.at(-1);
      if (previous) previous.end = i - 1;
      decls.push({
        name: match[1],
        exported: line.startsWith("export"),
        isDefault: /^export\s+default\b/.test(line),
        start: i,
        end: lines.length - 1,
      });
    });
    const imports = new Map<string, Imported>();
    for (const match of text.matchAll(IMPORT)) {
      const target = resolveSpecifier(path, match[3] ?? "");
      if (!target) continue;
      if (match[1]) imports.set(match[1], { file: target, name: "default" });
      for (const part of (match[2] ?? "").split(",")) {
        const [imported, local] = part
          .replace(/^\s*type\s+/, "")
          .split(/\s+as\s+/)
          .map((s) => s.trim());
        if (imported) imports.set(local || imported, { file: target, name: imported });
      }
    }
    // 늦게 불러온 모듈은 지역 이름이 없다 — 주소 문자열 그대로(`"./x"`)를 이름으로 두어, 그 문자열을 쓰는
    // 선언(`const Impl = lazy(() => import("./x"))`)이 그 모듈을 쓰는 것으로 본다.
    for (const match of text.matchAll(DYNAMIC_IMPORT)) {
      const target = resolveSpecifier(path, match[2] ?? "");
      if (target)
        imports.set(match[0].slice("import(".length, -1).trim(), { file: target, name: "default" });
    }
    return { path, lines, decls, imports };
  };

  const walk = (dir: string): string[] =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) return entry.name === "node_modules" ? [] : walk(path);
      return SOURCE.test(entry.name) && !SKIPPED.test(entry.name) ? [path] : [];
    });

  for (const root of [appRoot, domainRoot])
    if (fs.existsSync(root)) for (const path of walk(root)) files.set(path, parse(path));

  /** (파일, 내보낸 이름) → 가져다 쓰는 (파일, 지역 이름). */
  const importers = new Map<string, { file: string; local: string }[]>();
  for (const file of files.values()) {
    for (const [local, imported] of file.imports) {
      const key = `${imported.file}#${imported.name}`;
      const list = importers.get(key) ?? [];
      list.push({ file: file.path, local });
      importers.set(key, list);
    }
  }

  const bodyOf = (file: SourceFile, decl: Decl) =>
    stripComments(file.lines.slice(decl.start, decl.end + 1).join("\n"));

  /** 같은 파일에서 `names` 를 (거쳐서라도) 쓰는 선언까지 모두. */
  const closure = (
    file: SourceFile,
    names: Set<string>,
    exclude: ReadonlySet<string> = new Set()
  ): Set<string> => {
    const found = new Set(names);
    let grew = true;
    while (grew) {
      grew = false;
      for (const decl of file.decls) {
        if (found.has(decl.name) || exclude.has(decl.name)) continue;
        const body = bodyOf(file, decl);
        if ([...found].some((name) => wordRe(name).test(body))) {
          found.add(decl.name);
          grew = true;
        }
      }
    }
    return found;
  };

  // ─── 화면 주소·이름 ───────────────────────────────────────────────────────
  const activitiesPath = join(repoRoot, paths.activities);
  const entryPath = join(repoRoot, paths.entry);
  const routes = new Map<string, string>();
  const stackflowPath = join(repoRoot, paths.stackflow);
  const catalogTexts = (): Record<string, string> => {
    const file = join(repoRoot, "packages/copy/messages/ko.json");
    return fs.existsSync(file)
      ? (JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, string>)
      : {};
  };
  const texts = catalogTexts();

  const constantValue = (from: string, name: string, seen = new Set<string>()): string | null => {
    const source = files.get(from) ?? (fs.existsSync(from) ? parse(from) : null);
    if (!source || seen.has(`${from}#${name}`)) return null;
    seen.add(`${from}#${name}`);
    const text = source.lines.join("\n");
    const local = text.match(new RegExp(`(?:export\\s+)?const\\s+${name}\\s*=\\s*([\`"])(.*?)\\1`));
    if (local?.[2] !== undefined) {
      return local[2].replace(
        /\$\{(\w+)\}/g,
        (_, inner: string) => constantValue(from, inner, seen) ?? ""
      );
    }
    const imported = source.imports.get(name);
    return imported ? constantValue(imported.file, imported.name, seen) : null;
  };

  if (fs.existsSync(stackflowPath)) {
    const text = fs.readFileSync(stackflowPath, "utf8");
    for (const match of text.matchAll(/name:\s*"(\w+)",[\s\S]*?path:\s*("([^"]+)"|[A-Z_]+)/g)) {
      const path = match[3] ?? constantValue(stackflowPath, match[2] ?? "");
      if (match[1] && path) routes.set(match[1], path);
    }
  }

  const tabLabels = new Map<string, string>();
  const screensPath = join(repoRoot, paths.screens);
  if (fs.existsSync(screensPath)) {
    const text = fs.readFileSync(screensPath, "utf8");
    for (const match of text.matchAll(/key:\s*"(\w+)",\s*label:\s*(?:"([^"]+)"|m\.(\w+)\()/g)) {
      const label = match[2] ?? texts[match[3] ?? ""];
      if (match[1] && label) tabLabels.set(match[1], label);
    }
  }

  const activityTitle = (activities: SourceFile, name: string): string | null => {
    const decl = activities.decls.find((d) => d.name === `${name}Activity`);
    if (!decl) return null;
    const body = bodyOf(activities, decl);
    const fromCatalog = body.match(/title=\{m\.(\w+)\(/)?.[1];
    if (fromCatalog && texts[fromCatalog]) return texts[fromCatalog];
    return body.match(/title="([^"]+)"/)?.[1] ?? null;
  };

  const activityPage = (activities: SourceFile, name: string): AppPage => ({
    id: name,
    path: routes.get(name) ?? null,
    title: activityTitle(activities, name) ?? name,
  });

  const tabPage = (tab: string | null): AppPage =>
    tab
      ? { id: `Tabs:${tab}`, path: `/${tab}`, title: `${tabLabels.get(tab) ?? tab} 탭` }
      : { id: "Tabs", path: null, title: "모든 탭 (하단 탭바·앱바)" };

  /**
   * activities.tsx 안에서 `names` 에 닿는 화면. 하단 탭 화면 표(`TAB_SCREENS`)는 거치지 않고 펼친 뒤, 그 표에서
   * 닿은 이름을 쓰는 키(탭)를 따로 센다 — 안 그러면 탭 하나의 문구가 "모든 탭" 이 된다.
   */
  const pagesInActivities = (activities: SourceFile, names: Set<string>): AppPage[] => {
    const seeds = new Set([...names].filter((name) => name !== "TAB_SCREENS"));
    const reached = closure(activities, seeds, new Set(["TAB_SCREENS"]));
    const pages: AppPage[] = [];
    const tabScreens = activities.decls.find((d) => d.name === "TAB_SCREENS");
    if (tabScreens) {
      let tab: string | null = null;
      const tabs = new Set<string>();
      for (let i = tabScreens.start; i <= tabScreens.end; i += 1) {
        const line = stripComments(activities.lines[i] ?? "");
        tab = line.match(/^\s{2}(\w+):/)?.[1] ?? tab;
        if (tab && [...reached].some((name) => wordRe(name).test(line))) tabs.add(tab);
      }
      for (const key of tabs) pages.push(tabPage(key));
    }
    for (const name of reached) {
      if (name === "TabsActivity") pages.push(tabPage(null));
      else if (name.endsWith("Activity"))
        pages.push(activityPage(activities, name.replace(/Activity$/, "")));
    }
    return pages;
  };

  /** 앱 소스의 한 줄 → 화면들. */
  const pagesForAppLine = (path: string, line: number): AppPage[] => {
    const start = files.get(path);
    if (!start) return [];
    const decl = start.decls.filter((d) => d.start <= line).at(-1);
    if (!decl) return [];
    const found = new Map<string, AppPage>();
    const visited = new Set<string>();
    // `names`: 이 파일에서 닿은 이름 (맨 위 선언, 또는 다른 파일에서 가져온 지역 이름).
    const queue: { file: SourceFile; names: Set<string> }[] = [
      { file: start, names: new Set([decl.name]) },
    ];
    while (queue.length > 0) {
      const { file, names } = queue.shift() as { file: SourceFile; names: Set<string> };
      if (file.path === activitiesPath) {
        for (const page of pagesInActivities(file, names)) found.set(page.id, page);
        continue;
      }
      if (file.path === entryPath) {
        found.set(APP_GATE_PAGE.id, APP_GATE_PAGE);
        continue;
      }
      for (const name of closure(file, names)) {
        const decl = file.decls.find((d) => d.name === name);
        if (!decl?.exported || visited.has(`${file.path}#${name}`)) continue;
        visited.add(`${file.path}#${name}`);
        const importedBy = [
          ...(importers.get(`${file.path}#${name}`) ?? []),
          ...(decl.isDefault ? (importers.get(`${file.path}#default`) ?? []) : []),
        ];
        for (const user of importedBy) {
          const importer = files.get(user.file);
          if (!importer) continue;
          if (importer.path === activitiesPath) {
            // 화면 표(TAB_SCREENS)가 쓰는지 볼 수 있게 가져온 이름 그대로 넘긴다.
            queue.push({ file: importer, names: new Set([user.local]) });
            continue;
          }
          const users = new Set(
            importer.decls
              .filter((d) => wordRe(user.local).test(bodyOf(importer, d)))
              .map((d) => d.name)
          );
          if (users.size > 0) queue.push({ file: importer, names: users });
        }
      }
    }
    // 탭 하나와 "모든 탭" 이 함께 잡히면 더 좁은 쪽만.
    if (found.has("Tabs") && [...found.keys()].some((id) => id.startsWith("Tabs:")))
      found.delete("Tabs");
    return [...found.values()];
  };

  /** `경로:줄` (레포 기준, 줄은 1 부터) → 화면들. */
  const pagesFor = (file: string, line: number): AppPage[] => {
    if (file.startsWith(`${paths.appSrc}/`)) return pagesForAppLine(join(repoRoot, file), line - 1);
    if (file.startsWith(`${paths.domainSrc}/`)) {
      const pages = pagesForAppLine(join(repoRoot, file), line - 1);
      return pages.length > 0 ? pages : [SHARED_PAGE];
    }
    const outside = OUTSIDE_APP.find(({ prefix }) => file.startsWith(prefix));
    return outside ? [outside.page] : [];
  };

  return { pagesFor, relativePath: (path: string) => relative(repoRoot, path) };
}
