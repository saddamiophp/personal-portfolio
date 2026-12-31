"use client";

import { motion } from "motion/react";
import { useReducedMotion } from "@/lib/motion";
import { AGENT_LABEL, type NodeStatus } from "@/lib/demo-ui/state";
import type { AgentId } from "@/lib/demo-ui/contract";

/**
 * Animated agent graph (custom SVG + Motion). Loaded as its own lazy chunk via
 * next/dynamic in agent-demo.tsx (REQ-020). Purely decorative: the live log and
 * aria-live region carry the same information as text, so the SVG is hidden
 * from assistive tech.
 */
const POS: Record<AgentId, { x: number; y: number }> = {
  planner: { x: 80, y: 130 },
  projects: { x: 320, y: 55 },
  skills: { x: 320, y: 205 },
  writer: { x: 560, y: 130 },
};

const EDGES: [AgentId, AgentId][] = [
  ["planner", "projects"],
  ["planner", "skills"],
  ["projects", "writer"],
  ["skills", "writer"],
];

const STROKE: Record<NodeStatus, string> = {
  idle: "var(--color-muted)",
  active: "var(--color-cyan)",
  done: "var(--color-violet)",
};

export default function AgentGraph({
  nodes,
}: {
  nodes: Record<AgentId, NodeStatus>;
}) {
  const reduced = useReducedMotion();
  return (
    <svg
      viewBox="0 0 640 260"
      className="h-auto w-full"
      aria-hidden="true"
      focusable="false"
      data-testid="agent-graph"
    >
      {EDGES.map(([a, b]) => {
        const lit = nodes[a] !== "idle" && nodes[b] !== "idle";
        const reached = nodes[a] !== "idle";
        return (
          <motion.line
            key={`${a}-${b}`}
            x1={POS[a].x}
            y1={POS[a].y}
            x2={POS[b].x}
            y2={POS[b].y}
            strokeWidth={2}
            strokeDasharray="6 6"
            initial={false}
            animate={{
              stroke: lit
                ? "var(--color-cyan)"
                : reached
                  ? "var(--color-violet)"
                  : "var(--color-muted)",
              opacity: reached ? 1 : 0.35,
            }}
            transition={{ duration: reduced ? 0 : 0.4 }}
          />
        );
      })}
      {(Object.keys(POS) as AgentId[]).map((id) => {
        const status = nodes[id];
        const { x, y } = POS[id];
        return (
          <g key={id} data-node={id} data-status={status}>
            {status === "active" && !reduced ? (
              <motion.circle
                cx={x}
                cy={y}
                r={34}
                fill="none"
                strokeWidth={2}
                stroke="var(--color-cyan)"
                initial={{ opacity: 0.8, scale: 1 }}
                animate={{ opacity: 0, scale: 1.5 }}
                transition={{ duration: 1.2, repeat: Infinity }}
                style={{ transformOrigin: `${x}px ${y}px` }}
              />
            ) : null}
            <motion.circle
              cx={x}
              cy={y}
              r={32}
              strokeWidth={2.5}
              fill="var(--color-surface-2)"
              initial={false}
              animate={{
                stroke: STROKE[status],
                scale: status === "active" && !reduced ? 1.08 : 1,
              }}
              transition={{ duration: reduced ? 0 : 0.3 }}
              style={{ transformOrigin: `${x}px ${y}px` }}
            />
            {status === "done" ? (
              <path
                d={`M${x - 10} ${y} l7 7 l13 -14`}
                fill="none"
                stroke="var(--color-violet)"
                strokeWidth={3}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : null}
            <text
              x={x}
              y={y + 56}
              textAnchor="middle"
              fill="var(--color-ink)"
              fontSize={14}
              fontFamily="var(--font-mono)"
            >
              {AGENT_LABEL[id].replace(" specialist", "")}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
