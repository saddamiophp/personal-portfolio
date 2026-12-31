import type { AgentId, DemoEvent, FallbackReason } from "./contract";

export type NodeStatus = "idle" | "active" | "done";
export type LogEntry = {
  id: number;
  agent: AgentId;
  status: "start" | "done";
  text: string;
};

export type DemoState = {
  phase: "idle" | "running" | "done";
  /** "replay" once a fallback fires (or the status endpoint says so). */
  mode: "live" | "replay";
  fallbackReason?: FallbackReason;
  nodes: Record<AgentId, NodeStatus>;
  log: LogEntry[];
  answer: string;
  /** Short human sentence for the aria-live region. Tokens are never announced. */
  announcement: string;
};

export const AGENT_LABEL: Record<AgentId, string> = {
  planner: "Planner",
  projects: "Projects specialist",
  skills: "Skills specialist",
  writer: "Writer",
};

const idleNodes = (): DemoState["nodes"] => ({
  planner: "idle",
  projects: "idle",
  skills: "idle",
  writer: "idle",
});

export const initialState = (mode: DemoState["mode"] = "live"): DemoState => ({
  phase: "idle",
  mode,
  nodes: idleNodes(),
  log: [],
  answer: "",
  announcement: "",
});

export type DemoAction =
  | { kind: "start"; mode: DemoState["mode"] }
  | { kind: "event"; event: DemoEvent }
  | { kind: "reset"; mode: DemoState["mode"] };

export function demoReducer(state: DemoState, action: DemoAction): DemoState {
  if (action.kind === "reset") return initialState(action.mode);
  if (action.kind === "start") {
    return {
      ...initialState(action.mode),
      phase: "running",
      announcement:
        action.mode === "replay"
          ? "Replaying a recorded run."
          : "Agents started.",
    };
  }
  const e = action.event;
  switch (e.type) {
    case "step": {
      const text = `${AGENT_LABEL[e.agent]} ${e.status === "start" ? "started" : "finished"}${e.detail ? `: ${e.detail}` : ""}`;
      return {
        ...state,
        phase: "running",
        nodes: {
          ...state.nodes,
          [e.agent]: e.status === "start" ? "active" : "done",
        },
        log: [
          ...state.log,
          { id: state.log.length, agent: e.agent, status: e.status, text },
        ],
        announcement: text,
      };
    }
    case "token":
      return {
        ...state,
        nodes:
          state.nodes.writer === "idle"
            ? { ...state.nodes, writer: "active" }
            : state.nodes,
        answer: state.answer + e.text,
      };
    case "done":
      return {
        ...state,
        phase: "done",
        nodes: {
          planner: "done",
          projects: "done",
          skills: "done",
          writer: "done",
        },
        announcement: "Answer ready.",
      };
    case "fallback":
      // Clean slate: the replay starts from scratch and is labelled.
      return {
        ...initialState("replay"),
        phase: "running",
        fallbackReason: e.reason,
        announcement: "Live demo unavailable. Replaying a recorded run.",
      };
  }
}
