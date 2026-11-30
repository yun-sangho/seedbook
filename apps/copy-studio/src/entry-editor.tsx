import { type RefObject, useCallback, useEffect, useMemo, useState } from "react";
import type { AppPage, HistoryItem, StudioEntry } from "@seedbook/copy/studio";
import { CircleAlert, ExternalLink, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { checkDraft } from "./entries";
import { fetchHistory, type SaveOutcome, saveEntry, setReviewed } from "./studio-client";

/**
 * 고른 문구 고치기 — 저장 검사(`checkDraft`: 매개변수·문법·문구 규칙)를 통과해야 저장된다. 저장하면 ko.json 을 고치고
 * 확인함으로 표시한다 (서버가 같은 검사를 다시 한다). 고치는 중인 문구는 App 이 키마다 들고 있다(`draft`).
 */

function formatDate(iso: string | null): string {
  if (!iso) return "커밋 전 (지금 파일)";
  return new Date(iso).toLocaleString("ko-KR", { dateStyle: "medium", timeStyle: "short" });
}

/** 주소에 `:id` 같은 자리가 없으면 앱에서 바로 연다. */
function appLink(appUrl: string, path: string | null): string | null {
  return path && !path.includes(":") && !path.includes("(") ? `${appUrl}${path}` : null;
}

function variableLabel([name, kind]: [string, string]): string {
  return kind === "value" ? `{${name}}` : `{${name}, ${kind}}`;
}

export function EntryEditor({
  entry,
  draft: savedDraft,
  onDraft,
  onChanged,
  textareaRef,
  onBackToSearch,
  appUrl,
}: {
  entry: StudioEntry;
  /** 저장하지 않은 고침 (없으면 null). */
  draft: string | null;
  /** 고침을 바꾼다 (null 이면 버린다). */
  onDraft: (text: string | null) => void;
  onChanged: (entry: StudioEntry) => void;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  onBackToSearch: () => void;
  appUrl: string;
}) {
  const draft = savedDraft ?? entry.text;
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState<HistoryItem[] | null>(null);

  const loadHistory = useCallback(async () => {
    setHistory(await fetchHistory(entry.key).catch(() => []));
  }, [entry.key]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const check = useMemo(() => checkDraft(entry.key, entry.text, draft), [entry, draft]);
  const changed = draft !== entry.text;
  const canSave = changed && check.errors.length === 0 && !busy;
  const variables = Object.entries(entry.variables);
  const revertible = entry.committed !== null && entry.committed !== entry.text;

  const run = async (action: () => Promise<SaveOutcome>, done: string) => {
    setBusy(true);
    try {
      const result = await action();
      if (result.ok) {
        onChanged(result.entry);
        onDraft(null);
        toast.success(done);
        void loadHistory();
      } else {
        toast.error(result.problems.join(" · "));
      }
    } finally {
      setBusy(false);
    }
  };

  const save = (text: string) =>
    run(
      () => saveEntry(entry.key, text),
      "저장하고 확인함으로 표시했어요. 앱 탭은 다시 보거나 새로고침하면 바뀌어요."
    );

  const toggleReview = () =>
    run(
      () => setReviewed(entry.key, entry.review !== "approved"),
      entry.review === "approved" ? "확인을 취소했어요." : "확인함으로 표시했어요."
    );

  const onKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      if (canSave) void save(draft);
    } else if (event.key === "Escape") {
      event.preventDefault();
      onBackToSearch();
    }
  };

  return (
    <div className="flex max-w-3xl flex-col gap-6 p-6">
      <div className="flex items-start gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h2 className="break-all font-mono font-semibold">{entry.key}</h2>
          <p className="text-muted-foreground text-sm">
            구역 {entry.section}
            {variables.length > 0 && ` · 매개변수 ${variables.map(variableLabel).join(" ")}`}
          </p>
        </div>
        {entry.review === "approved" ? (
          <Badge variant="secondary">확인함</Badge>
        ) : (
          <Badge variant="outline">검수 전</Badge>
        )}
        <Button variant="outline" size="sm" disabled={busy || changed} onClick={toggleReview}>
          {entry.review === "approved" ? "확인 취소" : "이 문구 좋아요"}
        </Button>
      </div>

      <div className="flex flex-col gap-2">
        <Textarea
          ref={textareaRef}
          value={draft}
          onChange={(event) =>
            onDraft(event.target.value === entry.text ? null : event.target.value)
          }
          onKeyDown={onKeyDown}
          aria-label="문구"
          aria-invalid={check.errors.length > 0}
          className="min-h-28 text-base md:text-base"
        />
        {variables.length > 0 && (
          <p className="text-muted-foreground text-xs">
            매개변수는 이름·종류를 그대로 두어야 해요 (코드가 넘기는 값).
          </p>
        )}
        {check.errors.map((error) => (
          <p key={error} className="flex items-center gap-1.5 text-destructive text-sm">
            <CircleAlert className="size-4 shrink-0" />
            {error}
          </p>
        ))}
        {check.warnings.map((issue) => (
          <p
            key={`${issue.rule}-${issue.message}`}
            className="flex items-center gap-1.5 text-muted-foreground text-sm"
          >
            <TriangleAlert className="size-4 shrink-0" />
            {issue.suggestion ? `${issue.message} → ${issue.suggestion}` : issue.message}
          </p>
        ))}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Button disabled={!canSave} onClick={() => void save(draft)}>
            저장 <Kbd className="bg-primary-foreground/20 text-primary-foreground">⌘↵</Kbd>
          </Button>
          {changed && (
            <Button variant="ghost" onClick={() => onDraft(null)}>
              고친 것 버리기
            </Button>
          )}
          {revertible && (
            <Button
              variant="ghost"
              disabled={busy}
              onClick={() => void save(entry.committed ?? entry.text)}
            >
              커밋된 문구로 되돌리기
            </Button>
          )}
          <span className="ml-auto text-muted-foreground text-xs">
            <Kbd>Esc</Kbd> 검색으로
          </span>
        </div>
        {revertible && (
          <p className="text-muted-foreground text-sm">
            커밋된 문구: <span className="text-foreground">{entry.committed}</span>
          </p>
        )}
      </div>

      <Separator />
      <UsedOn entry={entry} appUrl={appUrl} />

      <Separator />
      <section className="flex flex-col gap-2">
        <h3 className="font-medium text-sm">이력 (git)</h3>
        {history === null && <p className="text-muted-foreground text-sm">읽는 중…</p>}
        <ul className="flex flex-col divide-y">
          {history?.map((item) => (
            <li key={item.commit ?? "working-tree"} className="flex items-start gap-3 py-2">
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="whitespace-pre-wrap">{item.text}</span>
                <span className="text-muted-foreground text-xs">
                  {formatDate(item.date)}
                  {item.subject ? ` · ${item.subject}` : ""}
                </span>
              </div>
              {item.text !== entry.text ? (
                <Button
                  variant="outline"
                  size="xs"
                  disabled={busy}
                  onClick={() => void save(item.text)}
                >
                  이 문구로
                </Button>
              ) : (
                <Badge variant="secondary">지금</Badge>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function UsedOn({ entry, appUrl }: { entry: StudioEntry; appUrl: string }) {
  const groups = useMemo(() => {
    const byPage = new Map<string, { page: AppPage | null; usages: string[] }>();
    for (const usage of entry.usages) {
      for (const page of usage.pages.length > 0 ? usage.pages : [null]) {
        const id = page?.id ?? "none";
        const group = byPage.get(id) ?? { page, usages: [] };
        group.usages.push(`${usage.file}:${usage.line}`);
        byPage.set(id, group);
      }
    }
    return [...byPage.values()];
  }, [entry.usages]);

  return (
    <section className="flex flex-col gap-2">
      <h3 className="font-medium text-sm">보이는 화면</h3>
      {groups.length === 0 && <p className="text-muted-foreground text-sm">코드에서 쓰지 않아요</p>}
      <ul className="flex flex-col divide-y">
        {groups.map(({ page, usages }) => {
          const link = appLink(appUrl, page?.path ?? null);
          return (
            <li key={page?.id ?? "none"} className="flex items-start gap-3 py-2">
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span>
                  {page ? page.title : "화면을 찾지 못함"}
                  {page?.path && (
                    <span className="ml-2 text-muted-foreground text-sm">{page.path}</span>
                  )}
                </span>
                {usages.map((usage) => (
                  <span key={usage} className="break-all font-mono text-muted-foreground text-xs">
                    {usage}
                  </span>
                ))}
              </div>
              {link && (
                <Button asChild variant="ghost" size="xs">
                  <a href={link} target="_blank" rel="noreferrer">
                    앱에서 열기 <ExternalLink />
                  </a>
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
