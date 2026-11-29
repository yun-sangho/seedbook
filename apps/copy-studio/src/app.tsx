import { type ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import { Badge } from "@mobile/seed-design/ui/badge";
import { Callout } from "@mobile/seed-design/ui/callout";
import { List, ListItem, ListRadioItem } from "@mobile/seed-design/ui/list";
import { ListHeader } from "@mobile/seed-design/ui/list-header";
import { Radiomark } from "@mobile/seed-design/ui/radio-group";
import { SearchInput } from "@mobile/seed-design/ui/search-input";
import { TextField, TextFieldTextarea } from "@mobile/seed-design/ui/text-field";
import { List as SeedList } from "@seed-design/react";
import type { AppPage, HistoryItem, StudioEntry } from "@seedbook/copy/studio";
import {
  checkDraft,
  type EntryFilter,
  filterEntries,
  isEdited,
  NO_FILTER,
  pagesOf,
  sectionsOf,
} from "./entries";
import { PhonePreview } from "./phone-preview";
import { previewTargets } from "./preview-targets";
import {
  fetchEntries,
  fetchHistory,
  type SaveOutcome,
  saveEntry,
  setReviewed,
} from "./studio-client";

/**
 * 문구 검수 앱 (dev 전용, 데스크탑 웹). 왼쪽 거르기(검수 상태·보기·화면·구역) · 가운데 문구 표 · 오른쪽 고치기.
 * 고른 키는 주소의 `#<키>` 라 새로고침해도 남는다. 화면은 앱의 SEED 스니펫(`@mobile/seed-design/ui`)을 쓰고,
 * SEED 에 없는 표(table)와 세 칸 배치만 토큰 클래스로 직접 둔다.
 */

const APP_URL = import.meta.env.SEEDBOOK_APP_URL;
/** 미리보기를 처음 여는 화면 — 지금 카탈로그로 옮긴 화면(설정). */
const DEFAULT_PREVIEW_PATH = "/settings";

function keyFromHash(): string | null {
  const key = decodeURIComponent(window.location.hash.slice(1));
  return key || null;
}

export function App() {
  const [entries, setEntries] = useState<StudioEntry[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(keyFromHash);
  const [filter, setFilter] = useState<EntryFilter>(NO_FILTER);
  const [previewPath, setPreviewPath] = useState(DEFAULT_PREVIEW_PATH);
  const [previewText, setPreviewText] = useState<string | null>(null);
  const [screenKeys, setScreenKeys] = useState<string[]>([]);

  const reload = useCallback(async () => {
    try {
      setEntries(await fetchEntries());
      setLoadError(null);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : String(error));
    }
  }, []);

  useEffect(() => {
    void reload();
    const onHash = () => setSelected(keyFromHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [reload]);

  const open = (key: string | null) => {
    window.history.replaceState(null, "", key ? `#${encodeURIComponent(key)}` : " ");
    setSelected(key);
    setPreviewText(null);
    // 지금 미리보기 화면에 없는 문구면 그 문구가 보이는 화면으로 옮긴다.
    const next = entries?.find((e) => e.key === key);
    if (next && !screenKeys.includes(next.key)) {
      const target = previewTargets(next.pages)[0];
      if (target) setPreviewPath(target.path);
    }
  };

  const onChanged = (entry: StudioEntry) => {
    setEntries((list) => list?.map((e) => (e.key === entry.key ? entry : e)) ?? null);
  };

  const shown = useMemo(() => (entries ? filterEntries(entries, filter) : []), [entries, filter]);
  const entry = entries?.find((e) => e.key === selected) ?? null;
  const targets = useMemo(() => (entry ? previewTargets(entry.pages) : []), [entry]);

  if (loadError) {
    return (
      <div className="p-x6">
        <Callout tone="critical" description={loadError} />
      </div>
    );
  }
  if (!entries) return <p className="t4-regular p-x6 text-fg-neutral-muted">문구를 읽는 중…</p>;

  return (
    <div className="flex h-screen flex-col bg-bg-layer-default text-fg-neutral">
      <StudioHeader entries={entries} />
      <div className="flex min-h-0 flex-1">
        {/* 문구를 고르는 동안은 거르기를 접어 표·고치기·미리보기가 한 화면에 들어오게 한다. */}
        {!entry && (
          <aside className="w-[260px] shrink-0 overflow-y-auto border-r border-stroke-neutral-muted pb-x6">
            <Filters entries={entries} filter={filter} onFilter={setFilter} />
          </aside>
        )}
        <main className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-center gap-x3 border-b border-stroke-neutral-muted px-x5 py-x3">
            <div className="max-w-[480px] flex-1">
              <SearchInput
                value={filter.query}
                onValueChange={(query) => setFilter({ ...filter, query })}
                placeholder="문구·키·화면으로 찾기"
              />
            </div>
            <span className="t4-regular text-fg-neutral-muted">{shown.length}개</span>
            {filter !== NO_FILTER && (
              <ActionButton variant="ghost" size="small" onClick={() => setFilter(NO_FILTER)}>
                거르기 지우기
              </ActionButton>
            )}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            <EntryTable
              entries={shown}
              selected={selected}
              onOpen={open}
              compact={entry !== null}
            />
          </div>
        </main>
        {entry && (
          <aside className="shrink-0 overflow-y-auto border-l border-stroke-neutral-muted">
            <EntryDetail
              key={entry.key}
              entry={entry}
              onClose={() => open(null)}
              onChanged={onChanged}
              onPreviewText={setPreviewText}
            />
          </aside>
        )}
        <aside className="w-[420px] shrink-0 overflow-y-auto overflow-x-hidden border-l border-stroke-neutral-muted p-x4">
          <PhonePreview
            path={previewPath}
            targets={targets}
            onPath={setPreviewPath}
            entry={entry}
            text={entry ? (previewText ?? entry.text) : null}
            entries={entries}
            screenKeys={screenKeys}
            onScreenKeys={setScreenKeys}
            onOpen={open}
          />
        </aside>
      </div>
    </div>
  );
}

// ─── 머리 ───────────────────────────────────────────────────────────────────

function StudioHeader({ entries }: { entries: StudioEntry[] }) {
  const approved = entries.filter((e) => e.review === "approved").length;
  const edited = entries.filter(isEdited).length;
  return (
    <header className="flex items-center gap-x4 border-b border-stroke-neutral-muted px-x5 py-x3">
      <h1 className="t6-bold">문구 검수</h1>
      <span className="t3-regular text-fg-neutral-muted">packages/copy/messages/ko.json</span>
      <span className="flex gap-x2">
        <Badge tone="positive" variant="weak">
          확인함 {approved}
        </Badge>
        <Badge tone="neutral" variant="weak">
          검수 전 {entries.length - approved}
        </Badge>
        {edited > 0 && (
          <Badge tone="informative" variant="weak">
            커밋 전 {edited}
          </Badge>
        )}
      </span>
      <a className="t4-medium ml-auto text-fg-neutral-muted underline" href={APP_URL}>
        앱 열기
      </a>
    </header>
  );
}

// ─── 거르기 ─────────────────────────────────────────────────────────────────

function FilterGroup({
  title,
  value,
  onValueChange,
  options,
}: {
  title: string;
  value: string;
  onValueChange: (value: string) => void;
  options: { value: string; title: ReactNode; detail?: ReactNode; count: number }[];
}) {
  return (
    <>
      <ListHeader>{title}</ListHeader>
      <List asChild>
        <SeedList.RadioRoot value={value} onValueChange={onValueChange} aria-label={title}>
          {options.map((option) => (
            <ListRadioItem
              key={option.value}
              value={option.value}
              title={option.title}
              detail={option.detail}
              prefix={<Radiomark tone="neutral" size="medium" />}
              suffix={<span className="t3-regular text-fg-neutral-muted">{option.count}</span>}
            />
          ))}
        </SeedList.RadioRoot>
      </List>
    </>
  );
}

function Filters({
  entries,
  filter,
  onFilter,
}: {
  entries: StudioEntry[];
  filter: EntryFilter;
  onFilter: (filter: EntryFilter) => void;
}) {
  const pages = useMemo(() => pagesOf(entries), [entries]);
  const sections = useMemo(() => sectionsOf(entries), [entries]);
  const approved = entries.filter((e) => e.review === "approved").length;
  return (
    <>
      <FilterGroup
        title="검수"
        value={filter.review}
        onValueChange={(review) => onFilter({ ...filter, review: review as EntryFilter["review"] })}
        options={[
          { value: "all", title: "전체", count: entries.length },
          { value: "pending", title: "검수 전", count: entries.length - approved },
          { value: "approved", title: "확인함", count: approved },
        ]}
      />
      <FilterGroup
        title="상태"
        value={filter.show}
        onValueChange={(show) => onFilter({ ...filter, show: show as EntryFilter["show"] })}
        options={[
          { value: "all", title: "전체", count: entries.length },
          { value: "edited", title: "커밋 전 수정", count: entries.filter(isEdited).length },
          {
            value: "issues",
            title: "경고·오류",
            count: entries.filter((e) => e.issues.length > 0).length,
          },
        ]}
      />
      <FilterGroup
        title="화면"
        value={filter.page}
        onValueChange={(page) => onFilter({ ...filter, page })}
        options={[
          { value: "all", title: "모든 화면", count: entries.length },
          ...pages.map(({ page, count }) => ({
            value: page.id,
            title: page.title,
            detail: page.path ?? undefined,
            count,
          })),
        ]}
      />
      <FilterGroup
        title="구역 (키 앞부분)"
        value={filter.section}
        onValueChange={(section) => onFilter({ ...filter, section })}
        options={[
          { value: "all", title: "전체", count: entries.length },
          ...sections.map(({ section, count }) => ({ value: section, title: section, count })),
        ]}
      />
    </>
  );
}

// ─── 표 ─────────────────────────────────────────────────────────────────────

function ReviewBadge({ entry }: { entry: StudioEntry }) {
  return entry.review === "approved" ? (
    <Badge tone="positive" variant="weak">
      확인함
    </Badge>
  ) : (
    <Badge tone="neutral" variant="outline">
      검수 전
    </Badge>
  );
}

function StateBadges({ entry }: { entry: StudioEntry }) {
  const errors = entry.issues.filter((issue) => issue.severity === "error").length;
  const warnings = entry.issues.length - errors;
  return (
    <span className="flex flex-wrap gap-x1">
      {isEdited(entry) && (
        <Badge tone="informative" variant="weak">
          {entry.committed === null ? "새 키" : "커밋 전"}
        </Badge>
      )}
      {errors > 0 && (
        <Badge tone="critical" variant="weak">
          오류 {errors}
        </Badge>
      )}
      {warnings > 0 && (
        <Badge tone="warning" variant="weak">
          경고 {warnings}
        </Badge>
      )}
    </span>
  );
}

function PageNames({ pages }: { pages: AppPage[] }) {
  if (pages.length === 0) return <span className="text-fg-neutral-subtle">쓰는 곳 없음</span>;
  return (
    <span className="flex flex-col gap-x0_5">
      {pages.map((page) => (
        <span key={page.id}>
          {page.title}
          {page.path && <span className="text-fg-neutral-subtle"> {page.path}</span>}
        </span>
      ))}
    </span>
  );
}

/** SEED 에 표(table) 컴포넌트가 없어 토큰 클래스로 둔다. */
function EntryTable({
  entries,
  selected,
  onOpen,
  compact,
}: {
  entries: StudioEntry[];
  selected: string | null;
  onOpen: (key: string) => void;
  /** 고치는 칸을 열었을 때 — 검수·문구만. */
  compact: boolean;
}) {
  if (entries.length === 0) {
    return <p className="t4-regular p-x8 text-center text-fg-neutral-muted">맞는 문구가 없어요</p>;
  }
  return (
    <table className="w-full border-collapse text-left">
      <thead className="t3-medium sticky top-0 z-[1] bg-bg-layer-default text-fg-neutral-muted">
        <tr className="border-b border-stroke-neutral-muted">
          <th className="w-[92px] px-x5 py-x2 font-medium">검수</th>
          <th className="px-x3 py-x2 font-medium">문구</th>
          {!compact && <th className="w-[26%] px-x3 py-x2 font-medium">화면</th>}
          {!compact && <th className="w-[120px] px-x3 py-x2 font-medium">상태</th>}
        </tr>
      </thead>
      <tbody>
        {entries.map((entry) => (
          <tr
            key={entry.key}
            onClick={() => onOpen(entry.key)}
            aria-selected={entry.key === selected}
            className="cursor-pointer border-b border-stroke-neutral-muted align-top hover:bg-bg-neutral-weak aria-selected:bg-bg-neutral-weak"
          >
            <td className="px-x5 py-x3">
              <ReviewBadge entry={entry} />
            </td>
            <td className="px-x3 py-x3">
              <button
                type="button"
                className="t5-regular block w-full text-left text-fg-neutral"
                onClick={() => onOpen(entry.key)}
              >
                {entry.text}
              </button>
              <span className="t2-regular font-mono text-fg-neutral-subtle">{entry.key}</span>
            </td>
            {!compact && (
              <td className="t3-regular px-x3 py-x3 text-fg-neutral-muted">
                <PageNames pages={entry.pages} />
              </td>
            )}
            {!compact && (
              <td className="px-x3 py-x3">
                <StateBadges entry={entry} />
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// ─── 고치기 ─────────────────────────────────────────────────────────────────

function formatDate(iso: string | null): string {
  if (!iso) return "커밋 전 (지금 파일)";
  return new Date(iso).toLocaleString("ko-KR", { dateStyle: "medium", timeStyle: "short" });
}

/** 주소에 `:id` 같은 자리가 없으면 앱에서 바로 연다. */
function appLink(path: string | null): string | null {
  return path && !path.includes(":") && !path.includes("(") ? `${APP_URL}${path}` : null;
}

function EntryDetail({
  entry,
  onClose,
  onChanged,
  onPreviewText,
}: {
  entry: StudioEntry;
  onClose: () => void;
  onChanged: (entry: StudioEntry) => void;
  /** 앱 미리보기에 보일 문구 (고치는 중인 문구가 검사를 통과하면 그 문구, 아니면 지금 문구). */
  onPreviewText: (text: string) => void;
}) {
  const [draft, setDraft] = useState(entry.text);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: "positive" | "critical"; text: string } | null>(
    null
  );
  const [history, setHistory] = useState<HistoryItem[] | null>(null);

  const loadHistory = useCallback(async () => {
    setHistory(await fetchHistory(entry.key).catch(() => []));
  }, [entry.key]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const check = useMemo(() => checkDraft(entry.key, entry.text, draft), [entry, draft]);
  const previewText = check.errors.length === 0 ? draft : entry.text;
  useEffect(() => onPreviewText(previewText), [onPreviewText, previewText]);
  const changed = draft !== entry.text;
  const variables = Object.entries(entry.variables);

  const run = async (action: () => Promise<SaveOutcome>, done: string) => {
    setBusy(true);
    setNotice(null);
    try {
      const result = await action();
      if (result.ok) {
        onChanged(result.entry);
        setDraft(result.entry.text);
        setNotice({ tone: "positive", text: done });
        void loadHistory();
      } else {
        setNotice({ tone: "critical", text: result.problems.join(" · ") });
      }
    } finally {
      setBusy(false);
    }
  };

  const save = (text: string) =>
    run(
      () => saveEntry(entry.key, text),
      "ko.json 에 저장하고 확인함으로 표시했어요. 다른 탭의 앱은 다시 앞으로 오거나 새로고침하면 바뀌어요."
    );

  const pagesByUsage = useMemo(() => {
    const groups = new Map<string, { page: AppPage | null; usages: string[] }>();
    for (const usage of entry.usages) {
      const pages = usage.pages.length > 0 ? usage.pages : [null];
      for (const page of pages) {
        const id = page?.id ?? "none";
        const group = groups.get(id) ?? { page, usages: [] };
        group.usages.push(`${usage.file}:${usage.line}`);
        groups.set(id, group);
      }
    }
    return [...groups.values()];
  }, [entry.usages]);

  return (
    <div className="flex">
      <div className="flex w-[440px] flex-col pb-x8">
        <div className="flex items-start gap-x2 px-x5 pt-x4">
          <div className="flex min-w-0 flex-1 flex-col gap-x1">
            <h2 className="t5-bold break-all font-mono">{entry.key}</h2>
            <p className="t3-regular text-fg-neutral-muted">
              구역 {entry.section}
              {variables.length > 0 &&
                ` · 매개변수 ${variables.map(([name, kind]) => (kind === "value" ? `{${name}}` : `{${name}, ${kind}}`)).join(" ")}`}
            </p>
          </div>
          <ActionButton variant="ghost" size="small" onClick={onClose}>
            닫기
          </ActionButton>
        </div>

        <section className="flex flex-col gap-x3 px-x5 pt-x4">
          <div className="flex items-center gap-x2">
            <ReviewBadge entry={entry} />
            <ActionButton
              variant="neutralWeak"
              size="small"
              disabled={busy || changed}
              onClick={() =>
                void run(
                  () => setReviewed(entry.key, entry.review !== "approved"),
                  entry.review === "approved" ? "확인을 취소했어요." : "확인함으로 표시했어요."
                )
              }
            >
              {entry.review === "approved" ? "확인 취소" : "이 문구 좋아요 (확인함)"}
            </ActionButton>
          </div>

          {entry.committed !== null && entry.committed !== entry.text && (
            <Callout tone="informative" title="커밋된 문구" description={entry.committed} />
          )}

          <TextField
            label="지금 문구"
            value={draft}
            onValueChange={({ value }) => setDraft(value)}
            invalid={check.errors.length > 0}
            errorMessage={check.errors.join(" · ") || undefined}
            description={
              variables.length > 0
                ? "매개변수는 이름·종류를 그대로 두어야 해요 (코드가 넘기는 값)."
                : undefined
            }
            hideCharacterCount
          >
            <TextFieldTextarea autoresize />
          </TextField>

          {check.warnings.map((issue) => (
            <Callout
              key={`${issue.rule}-${issue.message}`}
              tone="warning"
              description={
                issue.suggestion ? `${issue.message} → ${issue.suggestion}` : issue.message
              }
            />
          ))}

          {notice && <Callout tone={notice.tone} description={notice.text} />}

          <div className="flex flex-wrap gap-x2">
            <ActionButton
              size="medium"
              disabled={!changed || check.errors.length > 0}
              loading={busy && changed}
              onClick={() => void save(draft)}
            >
              저장
            </ActionButton>
            {changed && (
              <ActionButton
                variant="neutralWeak"
                size="medium"
                onClick={() => setDraft(entry.text)}
              >
                고친 것 버리기
              </ActionButton>
            )}
            {entry.committed !== null && entry.committed !== entry.text && (
              <ActionButton
                variant="neutralWeak"
                size="medium"
                disabled={busy}
                onClick={() => void save(entry.committed ?? entry.text)}
              >
                커밋된 문구로 되돌리기
              </ActionButton>
            )}
          </div>
        </section>

        <ListHeader className="pt-x6">보이는 화면</ListHeader>
        <List>
          {pagesByUsage.length === 0 && <ListItem title="코드에서 쓰지 않아요" />}
          {pagesByUsage.map(({ page, usages }) => {
            const link = appLink(page?.path ?? null);
            return (
              <ListItem
                key={page?.id ?? "none"}
                title={page ? page.title : "화면을 찾지 못함"}
                detail={
                  <span className="flex flex-col">
                    {page?.path && <span>{page.path}</span>}
                    {usages.map((usage) => (
                      <span key={usage} className="font-mono text-fg-neutral-subtle">
                        {usage}
                      </span>
                    ))}
                  </span>
                }
                suffix={
                  link ? (
                    <a
                      className="t3-medium text-fg-neutral-muted underline"
                      href={link}
                      target="_blank"
                      rel="noreferrer"
                    >
                      앱에서 열기
                    </a>
                  ) : undefined
                }
              />
            );
          })}
        </List>

        <ListHeader className="pt-x4">이력 (git)</ListHeader>
        <List>
          {history === null && <ListItem title="읽는 중…" />}
          {history?.map((item) => (
            <ListItem
              key={item.commit ?? "working-tree"}
              title={item.text}
              detail={`${formatDate(item.date)}${item.subject ? ` · ${item.subject}` : ""}`}
              suffix={
                item.text !== entry.text ? (
                  <ActionButton
                    variant="neutralWeak"
                    size="xsmall"
                    disabled={busy}
                    onClick={() => void save(item.text)}
                  >
                    이 문구로
                  </ActionButton>
                ) : (
                  <Badge tone="neutral" variant="weak">
                    지금
                  </Badge>
                )
              }
            />
          ))}
        </List>
      </div>
    </div>
  );
}
