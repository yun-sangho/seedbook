import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { AppPage, StudioEntry } from "@seedbook/copy/studio";
import { ExternalLink, SearchIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Toaster } from "@/components/ui/sonner";
import { cn } from "@/lib/utils";
import {
  type EntryFilter,
  filterEntries,
  isEdited,
  NO_FILTER,
  pagesOf,
  sectionsOf,
} from "./entries";
import { EntryEditor } from "./entry-editor";
import { fetchEntries } from "./studio-client";

/**
 * 문구 검수 앱 (dev 전용, 데스크탑 웹). 앱을 다른 탭에 띄워 두고, 화면에서 본 글자를 왼쪽 위 검색에 붙여 넣어 문구를
 * 찾고(채운 값·띄어쓰기가 달라도 찾는다) 오른쪽에서 고친다. 화면은 shadcn/ui (`src/components/ui`).
 *
 * 단축키: `/` 검색 · 검색에서 ↑↓ 고르기 · Enter 고치기 · 고치는 칸에서 ⌘Enter 저장 · Esc 검색으로.
 * 고른 키는 주소의 `#<키>` 라 새로고침해도 남는다. 저장하지 않은 고침은 다른 문구를 골라도 키마다 남는다.
 */

const APP_URL = import.meta.env.SEEDBOOK_APP_URL;
const ALL = "all";

function keyFromHash(): string | null {
  const key = decodeURIComponent(window.location.hash.slice(1));
  return key || null;
}

function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
  );
}

export function App() {
  const [entries, setEntries] = useState<StudioEntry[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(keyFromHash);
  const [filter, setFilter] = useState<EntryFilter>(NO_FILTER);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const searchRef = useRef<HTMLInputElement>(null);
  const editorRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    fetchEntries()
      .then((list) => setEntries(list))
      .catch((error: unknown) =>
        setLoadError(error instanceof Error ? error.message : String(error))
      );
    const onHash = () => setSelected(keyFromHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const select = useCallback((key: string | null) => {
    window.history.replaceState(null, "", key ? `#${encodeURIComponent(key)}` : " ");
    setSelected(key);
  }, []);

  const shown = useMemo(() => (entries ? filterEntries(entries, filter) : []), [entries, filter]);
  const entry = entries?.find((e) => e.key === selected) ?? null;

  // 찾은 문구가 바뀌면 맨 위 것을 고른다 — 찾고 Enter 만 누르면 고칠 수 있게.
  const firstShown = shown[0]?.key ?? null;
  useEffect(() => {
    if (!filter.query.trim() || firstShown === null) return;
    select(firstShown);
  }, [filter.query, firstShown, select]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "/" && !isTyping(event.target)) {
        event.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const onSearchKey = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const index = shown.findIndex((e) => e.key === selected);
      const step = event.key === "ArrowDown" ? 1 : -1;
      const next = shown[Math.min(Math.max(index + step, 0), shown.length - 1)];
      if (next) {
        select(next.key);
        document.getElementById(rowId(next.key))?.scrollIntoView({ block: "nearest" });
      }
    } else if (event.key === "Enter" && entry) {
      event.preventDefault();
      editorRef.current?.focus();
    }
  };

  const onChanged = (changed: StudioEntry) => {
    setEntries((list) => list?.map((e) => (e.key === changed.key ? changed : e)) ?? null);
  };

  const setDraft = useCallback((key: string, text: string | null) => {
    setDrafts((all) => {
      const { [key]: _, ...rest } = all;
      return text === null ? rest : { ...rest, [key]: text };
    });
  }, []);

  if (loadError) {
    return <p className="p-6 text-destructive">{loadError}</p>;
  }
  if (!entries) return <p className="p-6 text-muted-foreground">문구를 읽는 중…</p>;

  return (
    <div className="flex h-screen flex-col">
      <StudioHeader entries={entries} />
      <div className="flex min-h-0 flex-1">
        <section className="flex w-[44%] min-w-[420px] flex-col border-r">
          <div className="flex flex-col gap-2 border-b p-3">
            <div className="relative">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                ref={searchRef}
                autoFocus
                value={filter.query}
                onChange={(event) => setFilter({ ...filter, query: event.target.value })}
                onKeyDown={onSearchKey}
                placeholder="앱에서 본 글자를 붙여 넣거나, 키·화면 이름으로 찾기"
                className="h-11 pr-10 pl-9 text-base"
              />
              <Kbd className="absolute top-1/2 right-3 -translate-y-1/2">/</Kbd>
            </div>
            <Filters entries={entries} filter={filter} onFilter={setFilter} count={shown.length} />
          </div>
          <EntryList
            entries={shown}
            selected={selected}
            drafts={drafts}
            onSelect={(key) => {
              select(key);
              requestAnimationFrame(() => editorRef.current?.focus());
            }}
          />
        </section>
        <section className="min-w-0 flex-1 overflow-y-auto">
          {entry ? (
            <EntryEditor
              key={entry.key}
              entry={entry}
              draft={drafts[entry.key] ?? null}
              onDraft={(text) => setDraft(entry.key, text)}
              onChanged={onChanged}
              textareaRef={editorRef}
              onBackToSearch={() => searchRef.current?.focus()}
              appUrl={APP_URL}
            />
          ) : (
            <HowTo />
          )}
        </section>
      </div>
      <Toaster position="bottom-right" />
    </div>
  );
}

// ─── 머리 ───────────────────────────────────────────────────────────────────

function StudioHeader({ entries }: { entries: StudioEntry[] }) {
  const approved = entries.filter((e) => e.review === "approved").length;
  const edited = entries.filter(isEdited).length;
  return (
    <header className="flex h-12 shrink-0 items-center gap-3 border-b px-4">
      <h1 className="font-semibold">문구 검수</h1>
      <span className="font-mono text-muted-foreground text-xs">
        packages/copy/messages/ko.json
      </span>
      <span className="flex gap-1.5">
        <Badge variant="secondary">확인함 {approved}</Badge>
        <Badge variant="outline">검수 전 {entries.length - approved}</Badge>
        {edited > 0 && <Badge>커밋 전 {edited}</Badge>}
      </span>
      <Button asChild variant="outline" size="sm" className="ml-auto">
        <a href={APP_URL} target="_blank" rel="noreferrer">
          앱 열기 <ExternalLink />
        </a>
      </Button>
    </header>
  );
}

function HowTo() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center text-muted-foreground text-sm">
      <p className="font-medium text-base text-foreground">앱에서 본 글자로 문구를 찾아 고쳐요</p>
      <ol className="flex flex-col gap-1">
        <li>1. 위 "앱 열기" 로 앱을 다른 탭에 띄워 고칠 글자를 찾아요</li>
        <li>2. 그 글자를 왼쪽 검색에 붙여 넣어요 (금액·이름이 들어간 문장도 찾아요)</li>
        <li>3. Enter 로 고치고 ⌘Enter 로 저장해요 — 앱 탭은 다시 보거나 새로고침하면 바뀌어요</li>
      </ol>
    </div>
  );
}

// ─── 거르기 ─────────────────────────────────────────────────────────────────

function FilterSelect({
  label,
  value,
  onValueChange,
  options,
  className,
}: {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  options: { value: string; label: string; count?: number }[];
  className?: string;
}) {
  return (
    <Select value={value} onValueChange={onValueChange}>
      <SelectTrigger size="sm" aria-label={label} className={cn("min-w-0", className)}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
            {option.count !== undefined && (
              <span className="text-muted-foreground">{option.count}</span>
            )}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function Filters({
  entries,
  filter,
  onFilter,
  count,
}: {
  entries: StudioEntry[];
  filter: EntryFilter;
  onFilter: (filter: EntryFilter) => void;
  count: number;
}) {
  const pages = useMemo(() => pagesOf(entries), [entries]);
  const sections = useMemo(() => sectionsOf(entries), [entries]);
  const approved = entries.filter((e) => e.review === "approved").length;
  const filtered =
    filter.review !== ALL || filter.show !== ALL || filter.page !== ALL || filter.section !== ALL;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <FilterSelect
        label="검수"
        value={filter.review}
        onValueChange={(review) => onFilter({ ...filter, review: review as EntryFilter["review"] })}
        options={[
          { value: ALL, label: "검수: 전체" },
          { value: "pending", label: "검수 전", count: entries.length - approved },
          { value: "approved", label: "확인함", count: approved },
        ]}
      />
      <FilterSelect
        label="상태"
        value={filter.show}
        onValueChange={(show) => onFilter({ ...filter, show: show as EntryFilter["show"] })}
        options={[
          { value: ALL, label: "상태: 전체" },
          { value: "edited", label: "커밋 전 수정", count: entries.filter(isEdited).length },
          {
            value: "issues",
            label: "경고·오류",
            count: entries.filter((e) => e.issues.length > 0).length,
          },
        ]}
      />
      <FilterSelect
        label="화면"
        value={filter.page}
        onValueChange={(page) => onFilter({ ...filter, page })}
        className="max-w-[200px]"
        options={[
          { value: ALL, label: "화면: 전체" },
          ...pages.map(({ page, count }) => ({
            value: page.id,
            label: page.path ? `${page.title} ${page.path}` : page.title,
            count,
          })),
        ]}
      />
      <FilterSelect
        label="구역"
        value={filter.section}
        onValueChange={(section) => onFilter({ ...filter, section })}
        options={[
          { value: ALL, label: "구역: 전체" },
          ...sections.map(({ section, count }) => ({ value: section, label: section, count })),
        ]}
      />
      <span className="ml-auto text-muted-foreground text-sm">{count}개</span>
      {filtered && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onFilter({ ...NO_FILTER, query: filter.query })}
        >
          거르기 지우기
        </Button>
      )}
    </div>
  );
}

// ─── 목록 ───────────────────────────────────────────────────────────────────

function rowId(key: string): string {
  return `entry-${key}`;
}

function pageSummary(pages: readonly AppPage[]): string {
  const [first, ...rest] = pages;
  if (!first) return "쓰는 곳 없음";
  return rest.length > 0 ? `${first.title} 외 ${rest.length}곳` : first.title;
}

function EntryList({
  entries,
  selected,
  drafts,
  onSelect,
}: {
  entries: StudioEntry[];
  selected: string | null;
  drafts: Record<string, string>;
  onSelect: (key: string) => void;
}) {
  if (entries.length === 0) {
    return <p className="p-8 text-center text-muted-foreground text-sm">맞는 문구가 없어요</p>;
  }
  return (
    <ul className="min-h-0 flex-1 overflow-y-auto">
      {entries.map((entry) => {
        const errors = entry.issues.filter((issue) => issue.severity === "error").length;
        const warnings = entry.issues.length - errors;
        return (
          <li key={entry.key} id={rowId(entry.key)}>
            <button
              type="button"
              onClick={() => onSelect(entry.key)}
              aria-current={entry.key === selected}
              className="flex w-full flex-col gap-1 border-b px-4 py-2.5 text-left hover:bg-accent/60 aria-[current=true]:bg-accent"
            >
              <span className="line-clamp-3 whitespace-pre-wrap">{entry.text}</span>
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-muted-foreground text-xs">
                <span className="font-mono">{entry.key}</span>
                <span>· {pageSummary(entry.pages)}</span>
                {entry.review === "approved" && <Badge variant="secondary">확인함</Badge>}
                {drafts[entry.key] !== undefined && <Badge variant="outline">고치는 중</Badge>}
                {isEdited(entry) && <Badge>{entry.committed === null ? "새 키" : "커밋 전"}</Badge>}
                {errors > 0 && <Badge variant="destructive">오류 {errors}</Badge>}
                {warnings > 0 && <Badge variant="outline">경고 {warnings}</Badge>}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
