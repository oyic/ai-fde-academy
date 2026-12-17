"use client";

import { useState } from "react";
import { AlertTriangle, Cpu, DollarSign, Timer } from "lucide-react";
import type { DiagramNode, InteractiveDiagramSpec } from "@/types/curriculum";

const KIND_STYLES: Record<
  DiagramNode["kind"],
  { fill: string; stroke: string; badge: string }
> = {
  input: { fill: "#0f172a", stroke: "#38bdf8", badge: "#38bdf8" },
  process: { fill: "#0f172a", stroke: "#818cf8", badge: "#818cf8" },
  model: { fill: "#131c31", stroke: "#22d3ee", badge: "#22d3ee" },
  gate: { fill: "#1a1726", stroke: "#f59e0b", badge: "#f59e0b" },
  output: { fill: "#0d1f1c", stroke: "#34d399", badge: "#34d399" },
  fallback: { fill: "#23121b", stroke: "#fb7185", badge: "#fb7185" },
};

export function InteractiveDiagram({ spec }: { spec: InteractiveDiagramSpec }) {
  const [selectedId, setSelectedId] = useState<string>(spec.nodes[0]?.id ?? "");
  const activeNode = spec.nodes.find((n) => n.id === selectedId) ?? spec.nodes[0];

  const nodeMap = new Map(spec.nodes.map((n) => [n.id, n]));

  return (
    <div className="rounded-xl border border-slate-800 bg-[#0b101b] overflow-hidden">
      <div className="border-b border-slate-800 bg-[#0f1624] px-4 py-3">
        <h3 className="text-sm font-semibold text-white">{spec.title}</h3>
        <p className="text-xs text-slate-400">{spec.subtitle}</p>
      </div>

      {/* Responsive SVG Canvas */}
      <div className="overflow-x-auto bg-[#070b13] p-4">
        <svg
          viewBox={spec.viewBox}
          className="w-full min-w-[680px] h-auto select-none"
          role="img"
          aria-label={spec.title}
        >
          <defs>
            <marker
              id="arrow-head"
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#475569" />
            </marker>
          </defs>

          {/* Edges */}
          {spec.edges.map((edge) => {
            const fromNode = nodeMap.get(edge.from);
            const toNode = nodeMap.get(edge.to);
            if (!fromNode || !toNode) return null;

            const x1 = fromNode.x + fromNode.width;
            const y1 = fromNode.y + fromNode.height / 2;
            const x2 = toNode.x;
            const y2 = toNode.y + toNode.height / 2;
            const midX = (x1 + x2) / 2;
            const pathD =
              Math.abs(y1 - y2) < 4
                ? `M ${x1} ${y1} L ${x2 - 3} ${y2}`
                : `M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2 - 3} ${y2}`;

            return (
              <g key={`${edge.from}->${edge.to}`}>
                <path
                  d={pathD}
                  fill="none"
                  stroke={edge.dashed ? "#fb7185" : "#475569"}
                  strokeWidth="1.75"
                  strokeDasharray={edge.dashed ? "5 4" : undefined}
                  markerEnd="url(#arrow-head)"
                />
                {edge.label && (
                  <text
                    x={midX}
                    y={(y1 + y2) / 2 - 8}
                    textAnchor="middle"
                    fill={edge.dashed ? "#fda4af" : "#94a3b8"}
                    fontSize="10"
                    fontFamily="monospace"
                  >
                    {edge.label}
                  </text>
                )}
              </g>
            );
          })}

          {/* Clickable Nodes */}
          {spec.nodes.map((node) => {
            const style = KIND_STYLES[node.kind];
            const isSelected = node.id === activeNode?.id;
            return (
              <g
                key={node.id}
                onClick={() => setSelectedId(node.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSelectedId(node.id);
                  }
                }}
                role="button"
                tabIndex={0}
                aria-pressed={isSelected}
                className="cursor-pointer focus:outline-none"
              >
                {isSelected && (
                  <rect
                    x={node.x - 4}
                    y={node.y - 4}
                    width={node.width + 8}
                    height={node.height + 8}
                    rx="12"
                    fill="none"
                    stroke="#22d3ee"
                    strokeWidth="2"
                    opacity="0.8"
                  />
                )}
                <rect
                  x={node.x}
                  y={node.y}
                  width={node.width}
                  height={node.height}
                  rx="8"
                  fill={style.fill}
                  stroke={isSelected ? "#22d3ee" : style.stroke}
                  strokeWidth={isSelected ? "2" : "1.25"}
                />
                <rect
                  x={node.x}
                  y={node.y}
                  width={node.width}
                  height="4"
                  rx="2"
                  fill={style.badge}
                />
                <text
                  x={node.x + node.width / 2}
                  y={node.y + 34}
                  textAnchor="middle"
                  fill="#f8fafc"
                  fontSize="12"
                  fontWeight="600"
                >
                  {node.label}
                </text>
                <text
                  x={node.x + node.width / 2}
                  y={node.y + 53}
                  textAnchor="middle"
                  fill="#94a3b8"
                  fontSize="10"
                  fontFamily="monospace"
                >
                  {node.sublabel}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Node Inspector */}
      {activeNode && (
        <div className="border-t border-slate-800 bg-[#0f1624] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-cyan-400" />
              <span className="text-sm font-semibold text-white">
                {activeNode.label}
              </span>
              <span className="font-mono text-xs text-slate-400">
                ({activeNode.sublabel})
              </span>
            </div>
            <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[10px] uppercase text-slate-300">
              {activeNode.kind}
            </span>
          </div>

          <p className="text-xs leading-relaxed text-slate-300">
            {activeNode.whatHappens}
          </p>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-800 bg-[#090d16] p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-400">
                <AlertTriangle className="h-3.5 w-3.5" />
                Failure Modes
              </div>
              <ul className="mt-1.5 space-y-1 text-xs text-slate-300 list-disc pl-4">
                {activeNode.failureModes.map((fm, idx) => (
                  <li key={idx}>{fm}</li>
                ))}
              </ul>
            </div>

            <div className="space-y-2">
              <div className="rounded-lg border border-slate-800 bg-[#090d16] p-3">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-cyan-400">
                  <Timer className="h-3.5 w-3.5" />
                  Latency Impact
                </div>
                <p className="mt-1 text-xs text-slate-300">{activeNode.latencyImpact}</p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#090d16] p-3">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                  <DollarSign className="h-3.5 w-3.5" />
                  Cost Impact
                </div>
                <p className="mt-1 text-xs text-slate-300">{activeNode.costImpact}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
