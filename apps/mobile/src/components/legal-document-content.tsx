import type { ReactNode } from "react";
import { type LegalDocumentLink, LegalMarkdown } from "@mobile/components/legal-markdown";
import { koreanDate } from "@mobile/lib/legal-documents";
import { Article, Text } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";
import type { DocumentPage } from "@seedbook/domain/legal/catalog";

function Notice({ children }: { children: ReactNode }) {
  return (
    <div className="bg-bg-neutral-weak t4-regular text-fg-neutral rounded-r2 flex flex-col gap-x1 px-x4 py-x3 break-keep">
      {children}
    </div>
  );
}

/**
 * 시행일 줄. 문구(`m.<키>()`)는 이런 하위 컴포넌트가 그린다 — `LegalDocumentContent` 는 사이트의 서버 컴포넌트도
 * 그려 훅(`useCopyVersion`)을 부를 수 없고, 앱에서는 부모(`LegalDocumentView`)가 문구가 바뀌면 다시 그린다.
 */
function DateLine({ date, state }: { date: string; state: DocumentPage["state"] }) {
  return (
    <p className="t4-regular">
      {m.common_legal_effective_date({ date: koreanDate(date) })}
      {state === "upcoming" && ` ${m.common_legal_upcoming_mark()}`}
      {state === "past" && ` ${m.common_legal_past_mark()}`}
    </p>
  );
}

/** 다른 버전으로 가는 링크. 사이트는 주소(`/terms/<버전>`), 앱은 화면 전환으로 그린다. */
export type LegalVersionLink = (version: string | undefined, children: ReactNode) => ReactNode;

/**
 * 약관·개인정보처리방침 한 버전의 본문 (제목·시행일, 개정 안내, 본문, 버전 기록). 사이트 페이지
 * (`app/(site)/_components/legal-document-page.tsx`) 와 앱 화면(`legal-document-view.tsx`)이 함께 쓴다.
 */
export function LegalDocumentContent({
  page,
  today,
  renderVersionLink,
  renderDocumentLink,
  showTitle = true,
}: {
  page: DocumentPage;
  today: string;
  renderVersionLink: LegalVersionLink;
  /** 본문 안 약관 링크. 앱 화면은 앱 안에서 열고, 사이트는 주지 않아 보통 링크로 둔다. */
  renderDocumentLink?: LegalDocumentLink;
  /** 앱 화면은 앱바가 제목을 보여 주므로 본문 제목을 뺀다. */
  showTitle?: boolean;
}) {
  const { shown, state, history } = page;
  const dateLine = <DateLine date={shown.effectiveDate} state={state} />;

  return (
    <Article>
      <div className="t5-regular text-fg-neutral-muted flex flex-col gap-x6">
        {showTitle ? (
          <div className="flex flex-col gap-x2">
            <Text as="h1" textStyle="t10Bold" color="fg.neutral">
              {shown.title}
            </Text>
            {dateLine}
          </div>
        ) : (
          dateLine
        )}

        <VersionNotice page={page} renderVersionLink={renderVersionLink} />

        <LegalMarkdown source={shown.body} renderDocumentLink={renderDocumentLink} />

        {history.length > 1 && (
          <VersionHistory page={page} today={today} renderVersionLink={renderVersionLink} />
        )}
      </div>
    </Article>
  );
}

/** 시행 예정·지난 버전 안내 (지금 버전이면 다음 개정 안내). */
function VersionNotice({
  page,
  renderVersionLink,
}: {
  page: DocumentPage;
  renderVersionLink: LegalVersionLink;
}) {
  const { shown, state, current, next } = page;
  if (state === "current") {
    if (!next) return null;
    return (
      <Notice>
        <p>
          {m.common_legal_changes_from({ date: koreanDate(next.effectiveDate) })}
          {next.summary && ` ${next.summary}`}
        </p>
        {renderVersionLink(next.version, m.common_legal_view_next({ title: shown.title }))}
      </Notice>
    );
  }
  return (
    <Notice>
      {state === "upcoming" && shown.summary && (
        <p>{m.common_legal_upcoming_summary({ summary: shown.summary })}</p>
      )}
      {current && renderVersionLink(undefined, m.common_legal_view_current({ title: shown.title }))}
    </Notice>
  );
}

/** 버전 기록 — 지금 보는 버전은 글자, 다른 버전은 링크. */
function VersionHistory({
  page,
  today,
  renderVersionLink,
}: {
  page: DocumentPage;
  today: string;
  renderVersionLink: LegalVersionLink;
}) {
  const { shown, current, history } = page;
  return (
    <section className="flex flex-col gap-x3 pt-x7">
      <Text as="h2" textStyle="t6Bold" color="fg.neutral">
        {m.common_legal_history()}
      </Text>
      <ul className="flex flex-col gap-x1">
        {history.map((v) => {
          const effective = m.common_legal_history_effective({ date: koreanDate(v.effectiveDate) });
          return (
            <li key={v.version}>
              {v.version === shown.version ? (
                <span className="text-fg-neutral">{effective}</span>
              ) : (
                renderVersionLink(v.version, effective)
              )}
              {v.version === current?.version && ` ${m.common_legal_history_current_mark()}`}
              {v.effectiveDate > today && ` ${m.common_legal_history_upcoming_mark()}`}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
