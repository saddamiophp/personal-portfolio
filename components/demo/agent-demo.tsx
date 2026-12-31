"use client";

import dynamic from "next/dynamic";
import { useEffect, useId, useReducer, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { trackEvent } from "@/lib/analytics";
import {
  chooseReplayId,
  fetchStatus,
  loadReplay,
  streamRun,
} from "@/lib/demo-ui/client";
import {
  MAX_PROMPT_CHARS,
  checkPrompt,
  type DemoEvent,
  type Replay,
} from "@/lib/demo-ui/contract";
import { demoReducer, initialState } from "@/lib/demo-ui/state";
import { AgentLog } from "./agent-log";
import { ReplayPlayer } from "./replay-player";

// Separate lazy chunk for the graph (REQ-020): not in the initial bundle.
const AgentGraph = dynamic(() => import("./agent-graph"), {
  ssr: false,
  loading: () => (
    <div
      className="bg-surface-2/50 aspect-[640/260] w-full animate-pulse rounded-xl"
      aria-hidden="true"
    />
  ),
});

type Props = {
  suggestedPrompts: string[];
  /** Replay ids, index-aligned with suggestedPrompts (also sent as `suggestedId`). */
  replayIds: string[];
  repoUrl?: string;
};

export function AgentDemo({ suggestedPrompts, replayIds, repoUrl }: Props) {
  const [state, dispatch] = useReducer(demoReducer, undefined, () =>
    initialState("live"),
  );
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [replay, setReplay] = useState<Replay | null>(null);
  const [replayMissing, setReplayMissing] = useState(false);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [statusMode, setStatusMode] = useState<"live" | "replay">("live");
  const abortRef = useRef<AbortController | null>(null);
  const graphRef = useRef<HTMLDivElement>(null);
  const [graphNear, setGraphNear] = useState(false);
  const inputId = useId();
  const errorId = useId();

  // Up-front live/replay state (GET /api/demo/status).
  useEffect(() => {
    const ctrl = new AbortController();
    void fetchStatus(fetch, ctrl.signal).then((s) => {
      if (ctrl.signal.aborted) return;
      setStatusMode(s.mode);
      setRemaining(s.remainingForYou);
    });
    return () => ctrl.abort();
  }, []);
  useEffect(() => () => abortRef.current?.abort(), []);

  // Only fetch the graph chunk once the demo is near the viewport (REQ-020).
  useEffect(() => {
    const el = graphRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setGraphNear(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setGraphNear(true);
          io.disconnect();
        }
      },
      { rootMargin: "300px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const running = state.phase === "running";
  const tooLong = value.length > MAX_PROMPT_CHARS;
  const check = checkPrompt(value);
  const limitMessage = tooLong && !check.ok ? check.message : "";

  async function startReplay(opts: {
    replayId?: string;
    suggestedId?: string;
  }) {
    const id = chooseReplayId(replayIds, opts);
    const loaded = id ? await loadReplay(id) : null;
    if (loaded) {
      setReplay(loaded);
    } else {
      setReplayMissing(true);
      dispatch({ kind: "reset", mode: "replay" });
    }
  }

  async function run(prompt: string, suggestedId?: string) {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setReplay(null);
    setReplayMissing(false);
    setError("");
    trackEvent("demo_run", {
      source: suggestedId ? "suggested" : "typed",
      mode: statusMode,
    });

    if (statusMode === "replay") {
      dispatch({ kind: "start", mode: "replay" });
      await startReplay({ suggestedId });
      return;
    }
    dispatch({ kind: "start", mode: "live" });
    for await (const e of streamRun(
      { prompt, suggestedId },
      fetch,
      ctrl.signal,
    )) {
      if (ctrl.signal.aborted) return;
      dispatch({ kind: "event", event: e });
      if (e.type === "fallback") {
        await startReplay({ replayId: e.replayId, suggestedId });
        return;
      }
    }
  }

  function onReplayEvent(e: DemoEvent) {
    dispatch({ kind: "event", event: e });
  }
  // A replay without a trailing `done` event must still finish the run.
  function onReplayEnd() {
    dispatch({ kind: "event", event: { type: "done" } });
  }

  function submit(raw: string, suggestedId?: string) {
    const check = checkPrompt(raw);
    if (!check.ok) {
      setError(check.message);
      return;
    }
    void run(check.prompt, suggestedId);
  }

  const showReplayLabel =
    replayMissing || (state.mode === "replay" && state.phase !== "idle");

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_1fr]" data-testid="agent-demo">
      <div className="space-y-5">
        <p className="text-muted max-w-prose">
          A small multi-agent system: a <strong>planner</strong> routes your
          question to <strong>specialist</strong> agents that read this
          portfolio&rsquo;s content, then a <strong>writer</strong> streams the
          answer.{" "}
          {repoUrl ? (
            <a
              href={repoUrl}
              target="_blank"
              rel="noreferrer noopener"
              className="text-violet-text underline underline-offset-4"
            >
              View the source on GitHub
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          ) : null}
        </p>

        <div
          role="group"
          aria-label="Suggested prompts"
          className="flex flex-wrap gap-2"
        >
          {suggestedPrompts.slice(0, 4).map((p, i) => (
            <button
              key={p}
              type="button"
              data-testid="suggested-prompt"
              disabled={running}
              onClick={() => {
                setValue(p);
                submit(p, replayIds[i]);
              }}
              className="glass hover:bg-surface-2 min-h-11 rounded-full px-4 py-2 text-left text-sm disabled:opacity-50"
            >
              {p}
            </button>
          ))}
        </div>

        <form
          className="space-y-2"
          noValidate
          onSubmit={(ev) => {
            ev.preventDefault();
            submit(value);
          }}
        >
          <label htmlFor={inputId} className="text-sm font-medium">
            Ask your own question
          </label>
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              id={inputId}
              type="text"
              value={value}
              autoComplete="off"
              aria-invalid={tooLong || undefined}
              aria-describedby={error || tooLong ? errorId : undefined}
              onChange={(ev) => {
                setValue(ev.target.value);
                setError("");
              }}
              placeholder="e.g. Which projects use LangGraph?"
              className="glass text-ink placeholder:text-muted caret-auto min-h-11 flex-1 cursor-text rounded-xl px-4 py-2"
            />
            <Button
              type="submit"
              disabled={running || tooLong || !value.trim()}
            >
              {running ? "Running…" : "Run agents"}
            </Button>
          </div>
          <div className="flex justify-between gap-4 text-sm">
            <p
              id={errorId}
              role="alert"
              data-testid="input-error"
              className="text-(--color-warm)"
            >
              {limitMessage || error}
            </p>
            <p
              className={tooLong ? "text-(--color-warm)" : "text-muted"}
              aria-hidden="true"
            >
              {value.length}/{MAX_PROMPT_CHARS}
            </p>
          </div>
        </form>

        <p className="text-muted font-mono text-xs" data-testid="demo-status">
          {statusMode === "live"
            ? `Live mode${remaining !== null ? ` · ${remaining} run${remaining === 1 ? "" : "s"} left for you` : ""}`
            : "Replay mode · live runs are paused, recorded runs are shown instead"}
        </p>
      </div>

      <div className="space-y-4">
        {showReplayLabel ? (
          replay ? (
            <ReplayPlayer
              replay={replay}
              onEvent={onReplayEvent}
              onEnd={onReplayEnd}
            />
          ) : (
            <p
              data-testid="replay-label"
              className="inline-flex rounded-full border border-(--color-warm) px-3 py-1 font-mono text-xs tracking-wide text-(--color-warm) uppercase"
            >
              ● Replay mode
            </p>
          )
        ) : null}
        <div ref={graphRef} className="glass rounded-2xl p-4">
          {graphNear || running ? (
            <AgentGraph nodes={state.nodes} />
          ) : (
            <div
              className="bg-surface-2/50 aspect-[640/260] w-full rounded-xl"
              aria-hidden="true"
            />
          )}
        </div>
        <AgentLog entries={state.log} />
        {/* Single polite live region: step-level progress only, never tokens. */}
        <p aria-live="polite" role="status" className="sr-only">
          {state.announcement}
        </p>
        {state.phase !== "idle" || replayMissing ? (
          <div
            data-testid="final-answer"
            className="glass min-h-20 rounded-2xl p-4 whitespace-pre-wrap"
          >
            {state.answer ||
              (replayMissing
                ? "The recorded run isn't available right now. Please try again later."
                : "")}
          </div>
        ) : null}
      </div>
    </div>
  );
}
