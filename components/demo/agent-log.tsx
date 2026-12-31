import type { LogEntry } from "@/lib/demo-ui/state";

/** Test/semantic grouping: both specialists are "specialist". */
const group = (a: LogEntry["agent"]) =>
  a === "projects" || a === "skills" ? "specialist" : a;

/** Visible live log of agent steps. Not itself a live region (see agent-demo.tsx). */
export function AgentLog({ entries }: { entries: LogEntry[] }) {
  return (
    <ol
      aria-label="Agent activity log"
      className="glass min-h-24 space-y-2 rounded-2xl p-4 font-mono text-sm"
      data-testid="agent-log"
    >
      {entries.length === 0 ? (
        <li className="text-muted">Agent steps will appear here.</li>
      ) : (
        entries.map((e) => (
          <li
            key={e.id}
            data-agent={group(e.agent)}
            data-step-status={e.status}
            className={e.status === "done" ? "text-violet-text" : "text-ink"}
          >
            <span aria-hidden="true">{e.status === "done" ? "✓ " : "▸ "}</span>
            {e.text}
          </li>
        ))
      )}
    </ol>
  );
}
