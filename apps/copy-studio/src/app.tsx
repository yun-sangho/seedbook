import { useCallback, useEffect, useMemo, useState } from "react";
import { IconChevronLeftLine } from "@karrotmarket/react-monochrome-icon";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import { Badge } from "@mobile/seed-design/ui/badge";
import { Callout } from "@mobile/seed-design/ui/callout";
import { ChipTabsList, ChipTabsRoot, ChipTabsTrigger } from "@mobile/seed-design/ui/chip-tabs";
import { List, ListButtonItem, ListItem } from "@mobile/seed-design/ui/list";
import { ListHeader } from "@mobile/seed-design/ui/list-header";
import { SearchInput } from "@mobile/seed-design/ui/search-input";
import { SegmentedControl, SegmentedControlItem } from "@mobile/seed-design/ui/segmented-control";
import { TextField, TextFieldTextarea } from "@mobile/seed-design/ui/text-field";
import { PrefixIcon } from "@seed-design/react";
import type { HistoryItem, StudioEntry } from "@seedbook/copy/studio";
import {
  checkDraft,
  type EntryFilter,
  filterEntries,
  isEdited,
  type ShowFilter,
  sectionsOf,
} from "./entries";
import { fetchEntries, fetchHistory, saveEntry } from "./studio-client";

/**
 * 문구 검수 앱 (dev 전용, 모바일 우선). 목록 → 키를 누르면 고치는 화면. 고르는 키는 주소의 `#<키>` 라 뒤로 가기·
 * 새로고침이 된다. 화면은 앱의 SEED 스니펫을 그대로 쓴다 (`@mobile/seed-design/ui`).
 */

const APP_URL = import.meta.env.SEEDBOOK_APP_URL;

function keyFromHash(): string | null {
  const key = decodeURIComponent(window.location.hash.slice(1));
  return key || null;
}

export function App() {
  const [entries, setEntries] = useState<StudioEntry[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(keyFromHash);
  const [filter, setFilter] = useState<EntryFilter>({ query: "", section: "all", show: "all" });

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
    window.location.hash = key ? encodeURIComponent(key) : "";
    setSelected(key);
  };

  const onSaved = (entry: StudioEntry) => {
    setEntries((list) => list?.map((e) => (e.key === entry.key ? entry : e)) ?? null);
  };

  const entry = entries?.find((e) => e.key === selected) ?? null;

  return (
    <main className="mx-auto flex min-h-screen max-w-[640px] flex-col bg-bg-layer-default">
      {loadError && (
        <div className="p-x4">
          <Callout tone="critical" description={loadError} />
        </div>
      )}
      {entries === null && !loadError && (
        <p className="t4-regular p-x4 text-fg-neutral-muted">문구를 읽는 중…</p>
      )}
      {entries && entry && (
        <EntryDetail key={entry.key} entry={entry} onBack={() => open(null)} onSaved={onSaved} />
      )}
      {entries && !entry && (
        <EntryList entries={entries} filter={filter} onFilter={setFilter} onOpen={open} />
      )}
    </main>
  );
}

// ─── 목록 ───────────────────────────────────────────────────────────────────

function EntryBadges({ entry }: { entry: StudioEntry }) {
  const errors = entry.issues.filter((issue) => issue.severity === "error").length;
  const warnings = entry.issues.length - errors;
  return (
    <span className="flex shrink-0 flex-col items-end gap-x1">
      {isEdited(entry) && (
        <Badge tone="informative" variant="weak">
          {entry.committed === null ? "새 키" : "고침"}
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

function EntryList({
  entries,
  filter,
  onFilter,
  onOpen,
}: {
  entries: StudioEntry[];
  filter: EntryFilter;
  onFilter: (filter: EntryFilter) => void;
  onOpen: (key: string) => void;
}) {
  const sections = useMemo(() => sectionsOf(entries), [entries]);
  const shown = useMemo(() => filterEntries(entries, filter), [entries, filter]);
  const edited = useMemo(() => entries.filter(isEdited).length, [entries]);

  return (
    <>
      <header className="sticky top-0 z-10 flex flex-col gap-x3 bg-bg-layer-default px-x4 pt-x4 pb-x2">
        <div className="flex items-baseline justify-between gap-x2">
          <h1 className="t7-bold text-fg-neutral">문구 검수</h1>
          <a className="t3-medium text-fg-neutral-muted underline" href={`${APP_URL}/settings`}>
            앱 열기
          </a>
        </div>
        <p className="t3-regular text-fg-neutral-muted">
          packages/copy/messages/ko.json · 키 {entries.length}개 · 고친 것 {edited}개 (커밋 전)
        </p>
        <SearchInput
          value={filter.query}
          onValueChange={(query) => onFilter({ ...filter, query })}
          placeholder="키나 문구로 찾기"
        />
        <ChipTabsRoot
          value={filter.section}
          onValueChange={(section) => onFilter({ ...filter, section })}
          variant="neutralSolid"
          size="medium"
        >
          <ChipTabsList className="flex-wrap">
            <ChipTabsTrigger value="all">전체 {entries.length}</ChipTabsTrigger>
            {sections.map(({ section, count }) => (
              <ChipTabsTrigger key={section} value={section}>
                {section} {count}
              </ChipTabsTrigger>
            ))}
          </ChipTabsList>
        </ChipTabsRoot>
        <SegmentedControl
          aria-label="보기"
          value={filter.show}
          onValueChange={(show) => onFilter({ ...filter, show: show as ShowFilter })}
          className="w-full"
        >
          <SegmentedControlItem value="all">전체</SegmentedControlItem>
          <SegmentedControlItem value="edited">고친 것</SegmentedControlItem>
          <SegmentedControlItem value="issues">경고·오류</SegmentedControlItem>
        </SegmentedControl>
      </header>
      {shown.length === 0 ? (
        <p className="t4-regular px-x4 py-x8 text-center text-fg-neutral-muted">
          맞는 문구가 없어요
        </p>
      ) : (
        <List>
          {shown.map((entry) => (
            <ListButtonItem
              key={entry.key}
              title={entry.text}
              detail={entry.key}
              suffix={<EntryBadges entry={entry} />}
              onClick={() => onOpen(entry.key)}
            />
          ))}
        </List>
      )}
    </>
  );
}

// ─── 고치기 ─────────────────────────────────────────────────────────────────

function formatDate(iso: string | null): string {
  if (!iso) return "커밋 전 (지금 파일)";
  return new Date(iso).toLocaleString("ko-KR", { dateStyle: "medium", timeStyle: "short" });
}

function EntryDetail({
  entry,
  onBack,
  onSaved,
}: {
  entry: StudioEntry;
  onBack: () => void;
  onSaved: (entry: StudioEntry) => void;
}) {
  const [draft, setDraft] = useState(entry.text);
  const [saving, setSaving] = useState(false);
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
  const changed = draft !== entry.text;
  const variables = Object.entries(entry.variables);

  const save = async (text: string) => {
    setSaving(true);
    setNotice(null);
    try {
      const result = await saveEntry(entry.key, text);
      if (result.ok) {
        onSaved(result.entry);
        setDraft(result.entry.text);
        setNotice({
          tone: "positive",
          text: "ko.json 에 저장했어요. 앱은 다시 앞으로 오거나 새로고침하면 바뀌어요.",
        });
        void loadHistory();
      } else {
        setNotice({ tone: "critical", text: result.problems.join(" · ") });
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <header className="sticky top-0 z-10 flex items-center gap-x2 bg-bg-layer-default px-x2 py-x2">
        <ActionButton variant="ghost" size="small" onClick={onBack}>
          <PrefixIcon svg={<IconChevronLeftLine />} />
          목록
        </ActionButton>
      </header>
      <section className="flex flex-col gap-x4 px-x4 pb-x8">
        <div className="flex flex-col gap-x1">
          <h1 className="t5-bold break-all text-fg-neutral">{entry.key}</h1>
          <p className="t3-regular text-fg-neutral-muted">
            구역 {entry.section}
            {variables.length > 0 &&
              ` · 매개변수 ${variables.map(([name, kind]) => (kind === "value" ? `{${name}}` : `{${name}, ${kind}}`)).join(" ")}`}
          </p>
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

        <div className="flex flex-col gap-x2">
          <ActionButton
            size="large"
            disabled={!changed || check.errors.length > 0}
            loading={saving}
            onClick={() => void save(draft)}
          >
            저장
          </ActionButton>
          {changed && (
            <ActionButton variant="neutralWeak" size="medium" onClick={() => setDraft(entry.text)}>
              고친 것 버리기
            </ActionButton>
          )}
          {entry.committed !== null && entry.committed !== entry.text && (
            <ActionButton
              variant="neutralWeak"
              size="medium"
              disabled={saving}
              onClick={() => void save(entry.committed ?? entry.text)}
            >
              커밋된 문구로 되돌리기
            </ActionButton>
          )}
        </div>
      </section>

      <ListHeader>쓰는 곳 {entry.usages.length}</ListHeader>
      <List>
        {entry.usages.length === 0 ? (
          <ListItem title="코드에서 쓰지 않아요" />
        ) : (
          entry.usages.map((usage) => <ListItem key={usage} title={usage} />)
        )}
      </List>

      <ListHeader>이력 (git)</ListHeader>
      <List className="pb-x8">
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
                  disabled={saving}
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
    </>
  );
}
