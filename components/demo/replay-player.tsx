"use client";

import { useEffect, useRef } from "react";
import { playReplay } from "@/lib/demo-ui/replay";
import type { DemoEvent, Replay } from "@/lib/demo-ui/contract";

/**
 * Plays a recorded run (public/replays/*.json) and shows the visible
 * "Replay mode" label (REQ-007). Renders no raw error text, ever.
 */
export function ReplayPlayer({
  replay,
  onEvent,
  onEnd,
}: {
  replay: Replay;
  onEvent: (e: DemoEvent) => void;
  onEnd?: () => void;
}) {
  const handler = useRef(onEvent);
  const end = useRef(onEnd);
  useEffect(() => {
    handler.current = onEvent;
    end.current = onEnd;
  });

  useEffect(() => {
    const ctrl = new AbortController();
    void playReplay(replay.events, (e) => handler.current(e), ctrl.signal).then(
      () => {
        if (!ctrl.signal.aborted) end.current?.();
      },
    );
    return () => ctrl.abort();
  }, [replay]);

  return (
    <p
      data-testid="replay-label"
      className="inline-flex items-center gap-2 rounded-full border border-(--color-warm) px-3 py-1 font-mono text-xs tracking-wide text-(--color-warm) uppercase"
    >
      <span aria-hidden="true">●</span> Replay mode
      <span className="text-muted normal-case">
        — a recorded run: &ldquo;{replay.prompt}&rdquo;
      </span>
    </p>
  );
}
