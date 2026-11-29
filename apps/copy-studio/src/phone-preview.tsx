import { useEffect, useRef, useState } from "react";
import { Callout } from "@mobile/seed-design/ui/callout";
import { ChipTabsList, ChipTabsRoot, ChipTabsTrigger } from "@mobile/seed-design/ui/chip-tabs";
import { List, ListButtonItem } from "@mobile/seed-design/ui/list";
import { ListHeader } from "@mobile/seed-design/ui/list-header";
import type { StudioEntry } from "@seedbook/copy/studio";
import type { PreviewTarget } from "./preview-targets";

/**
 * 실제 앱 화면 미리보기 — 이 슬롯의 앱 dev 서버를 휴대폰 크기 iframe 으로 띄운다. 앱 쪽 다리(`apps/mobile/src/
 * components/dev-tools/copy-preview-bridge.tsx`, dev 전용)가 미리보기 계정으로 들어가고, 고치는 중인 문구를 받아 바로
 * 보이고 그 자리에 테두리를 그리고, 지금 화면에 보이는 키를 알려 준다.
 *
 * 주소는 `127.0.0.1` 로 연다 — 검수 앱(`localhost`)과 다른 사이트라 앱 저장소·로그인이 다른 탭의 앱과 섞이지 않는다.
 * 휴대폰 틀(iframe 테두리)은 SEED 에 없어 토큰 클래스로 둔다.
 */

export const PREVIEW_URL = import.meta.env.SEEDBOOK_APP_URL.replace("localhost", "127.0.0.1");
const STUDIO_SOURCE = "seedbook-copy-studio";
const APP_SOURCE = "seedbook-app";

interface AppMessage {
  source?: string;
  type?: string;
  rejected?: string | null;
  keys?: string[];
}

export function PhonePreview({
  path,
  targets,
  onPath,
  entry,
  text,
  entries,
  screenKeys,
  onScreenKeys,
  onOpen,
}: {
  /** 미리보기 주소 (앱 경로). */
  path: string;
  /** 고른 문구가 보이는 화면들 (칩으로 옮긴다). */
  targets: readonly PreviewTarget[];
  onPath: (path: string) => void;
  /** 고른 문구 (없으면 테두리 없이 화면만). */
  entry: StudioEntry | null;
  /** 앱에 보일 문구 (고치는 중이면 그 문구). */
  text: string | null;
  entries: readonly StudioEntry[];
  screenKeys: readonly string[];
  onScreenKeys: (keys: string[]) => void;
  onOpen: (key: string) => void;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  // 앱이 "ready" 를 보낼 때마다 올린다 — 앱 안에서 다시 불러와도 문구를 다시 보낸다.
  const [readyCount, setReadyCount] = useState(0);
  const [rejected, setRejected] = useState<string | null>(null);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== frame.current?.contentWindow) return;
      const data = event.data as AppMessage;
      if (data?.source !== APP_SOURCE) return;
      if (data.type === "ready") setReadyCount((count) => count + 1);
      if (data.type === "shown") setRejected(data.rejected ?? null);
      if (data.type === "keys") onScreenKeys(data.keys ?? []);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [onScreenKeys]);

  const key = entry?.key ?? null;
  useEffect(() => {
    if (readyCount === 0) return;
    const message =
      key && text !== null
        ? { source: STUDIO_SOURCE, type: "show", key, text }
        : { source: STUDIO_SOURCE, type: "clear" };
    frame.current?.contentWindow?.postMessage(message, PREVIEW_URL);
  }, [readyCount, key, text]);

  const byKey = new Map(entries.map((e) => [e.key, e]));
  const onScreen = screenKeys.flatMap((k) => byKey.get(k) ?? []);

  return (
    <div className="flex flex-col gap-x3">
      {targets.length > 1 && (
        <ChipTabsRoot
          value={targets.find((t) => t.path === path)?.id ?? ""}
          onValueChange={(id) => {
            const next = targets.find((t) => t.id === id);
            if (next) onPath(next.path);
          }}
          variant="neutralSolid"
          size="medium"
        >
          <ChipTabsList className="flex-wrap">
            {targets.map((t) => (
              <ChipTabsTrigger key={t.id} value={t.id}>
                {t.title}
              </ChipTabsTrigger>
            ))}
          </ChipTabsList>
        </ChipTabsRoot>
      )}
      {entry && targets.length === 0 && (
        <Callout
          tone="neutral"
          description="이 문구는 바로 열 수 있는 화면이 없어요 (고른 항목이 있어야 하는 화면, 또는 서버 문구). 미리보기 안을 눌러 찾아가 보세요."
        />
      )}
      <div className="w-[375px] overflow-hidden rounded-[28px] border-[6px] border-stroke-neutral-muted bg-bg-layer-default">
        <iframe
          ref={frame}
          key={path}
          title="앱 화면 미리보기"
          src={`${PREVIEW_URL}${path}`}
          className="block h-[720px] w-full border-0"
        />
      </div>
      <p className="t3-regular w-[375px] text-fg-neutral-muted">
        미리보기 계정(늘 같은 데이터)이에요. 화면 안을 눌러 다른 상태로 옮겨도 되고, 빨간 테두리가
        고른 문구 자리예요. 고치는 중인 문구가 저장 전에도 바로 보여요.
      </p>
      {rejected && (
        <Callout tone="warning" description={`앱이 이 문구를 보이지 못해요: ${rejected}`} />
      )}
      <ListHeader>이 화면에 보이는 문구 {onScreen.length}</ListHeader>
      <List className="w-[375px] min-w-0">
        {onScreen.map((e) => (
          <ListButtonItem
            key={e.key}
            title={e.text}
            detail={e.key}
            onClick={() => onOpen(e.key)}
            aria-current={e.key === key}
            className="aria-[current=true]:bg-bg-neutral-weak"
          />
        ))}
      </List>
    </div>
  );
}
