"use client";

import { useState } from "react";
import { Activity, AlertTriangle, CheckCircle2 } from "lucide-react";
import { useProgress } from "@/components/ProgressProvider";

interface WaterfallTrace {
  id: string;
  label: string;
  slaMs: number;
  cacheHit: boolean;
  inputTokens: number;
  outputTokens: number;
  spans: Array<{ name: string; ms: number; color: string }>;
  trueBottleneck: string;
}

const TRACES: WaterfallTrace[] = [
  {
    id: "healthy",
    label: "1. Healthy Baseline (1.25s)",
    slaMs: 2500,
    cacheHit: true,
    inputTokens: 2800,
    outputTokens: 190,
    spans: [
      { name: "embed", ms: 32, color: "bg-sky-400" },
      { name: "retrieve", ms: 48, color: "bg-indigo-400" },
      { name: "llm_ttft", ms: 320, color: "bg-cyan-400" },
      { name: "llm_decode", ms: 710, color: "bg-emerald-400" },
      { name: "erp_write", ms: 140, color: "bg-violet-400" },
    ],
    trueBottleneck: "llm_decode",
  },
  {
    id: "cache-bust",
    label: "2. TTFT Cache-Bust Spike (3.9s)",
    slaMs: 2500,
    cacheHit: false,
    inputTokens: 18500,
    outputTokens: 210,
    spans: [
      { name: "embed", ms: 35, color: "bg-sky-400" },
      { name: "retrieve", ms: 65, color: "bg-indigo-400" },
      { name: "llm_ttft", ms: 2950, color: "bg-rose-400" },
      { name: "llm_decode", ms: 720, color: "bg-emerald-400" },
      { name: "erp_write", ms: 130, color: "bg-violet-400" },
    ],
    trueBottleneck: "llm_ttft",
  },
  {
    id: "decode-spike",
    label: "3. Decode Verbosity Spike (5.4s)",
    slaMs: 2500,
    cacheHit: true,
    inputTokens: 3100,
    outputTokens: 1480,
    spans: [
      { name: "embed", ms: 30, color: "bg-sky-400" },
      { name: "retrieve", ms: 55, color: "bg-indigo-400" },
      { name: "llm_ttft", ms: 360, color: "bg-cyan-400" },
      { name: "llm_decode", ms: 4820, color: "bg-rose-400" },
      { name: "erp_write", ms: 135, color: "bg-violet-400" },
    ],
    trueBottleneck: "llm_decode",
  },
];

export function Lab43TraceWaterfall({ lessonId }: { lessonId: string }) {
  const { saveLabState } = useProgress();
  const [traceId, setTraceId] = useState("cache-bust");
  const [flaggedSpan, setFlaggedSpan] = useState<string>("");

  const trace = TRACES.find((t) => t.id === traceId) ?? TRACES[0];
  const totalMs = trace.spans.reduce((s, sp) => s + sp.ms, 0);
  const slaBreached = totalMs > trace.slaMs;
  const unitCostUsd =
    (trace.inputTokens * (trace.cacheHit ? 0.075 : 0.15) + trace.outputTokens * 0.6) /
    1_000_000;

  const isDiagnosisCorrect = flaggedSpan === trace.trueBottleneck;

  const handleFlagBottleneck = async (spanName: string) => {
    setFlaggedSpan(spanName);
    await saveLabState(lessonId, {
      passed: spanName === trace.trueBottleneck,
      lastInput: { traceId, flaggedSpan: spanName },
      lastOutput: { totalMs, slaBreached, correct: spanName === trace.trueBottleneck },
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-slate-800 bg-[#090d16] p-4 space-y-3 text-xs">
        <div className="flex items-center gap-2 font-semibold text-white">
          <Activity className="h-3.5 w-3.5 text-cyan-400" />
          Select Production Trace Snapshot
        </div>

        <div className="space-y-1.5">
          {TRACES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTraceId(t.id);
                setFlaggedSpan("");
              }}
              className={`w-full rounded-md border px-3 py-2 text-left transition-colors ${
                traceId === t.id
                  ? "border-cyan-500/50 bg-cyan-500/10 text-cyan-200"
                  : "border-slate-800 bg-[#0f1624] text-slate-300 hover:border-slate-600"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Summary Metrics */}
        <div className="grid grid-cols-3 gap-2 font-mono text-[11px]">
          <div className="rounded border border-slate-800 bg-[#0f1624] p-2">
            <div className="text-[10px] text-slate-500">TOTAL / SLA</div>
            <div className={slaBreached ? "text-rose-300 font-bold" : "text-emerald-300 font-bold"}>
              {totalMs}ms / {trace.slaMs}ms
            </div>
          </div>
          <div className="rounded border border-slate-800 bg-[#0f1624] p-2">
            <div className="text-[10px] text-slate-500">PREFIX CACHE</div>
            <div className={trace.cacheHit ? "text-emerald-300 font-bold" : "text-amber-300 font-bold"}>
              {trace.cacheHit ? "HIT" : "MISS"}
            </div>
          </div>
          <div className="rounded border border-slate-800 bg-[#0f1624] p-2">
            <div className="text-[10px] text-slate-500">UNIT COST</div>
            <div className="text-cyan-300 font-bold">${unitCostUsd.toFixed(5)}</div>
          </div>
        </div>

        {/* Waterfall Bars */}
        <div className="space-y-2 pt-1">
          <div className="text-[11px] font-medium text-slate-300">
            Click the bottleneck span to flag it:
          </div>
          {trace.spans.map((sp) => {
            const pct = Math.max(2, Math.round((sp.ms / totalMs) * 100));
            const isSelected = flaggedSpan === sp.name;
            return (
              <button
                key={sp.name}
                type="button"
                onClick={() => handleFlagBottleneck(sp.name)}
                className={`w-full text-left rounded border p-2 transition-colors ${
                  isSelected
                    ? "border-cyan-500/60 bg-cyan-950/20"
                    : "border-slate-800/80 bg-[#0f1624] hover:border-slate-600"
                }`}
              >
                <div className="flex justify-between font-mono text-[10px] mb-1">
                  <span className="text-slate-200">{sp.name}</span>
                  <span className="text-slate-400">
                    {sp.ms}ms ({pct}%)
                  </span>
                </div>
                <div className="h-2 w-full rounded bg-slate-800 overflow-hidden">
                  <div className={`h-full ${sp.color}`} style={{ width: `${pct}%` }} />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {flaggedSpan && (
        <div
          className={`rounded-lg border p-3.5 text-xs flex items-start gap-2 ${
            isDiagnosisCorrect
              ? "border-emerald-500/40 bg-emerald-950/20 text-emerald-200"
              : "border-amber-500/40 bg-amber-950/20 text-amber-200"
          }`}
        >
          {isDiagnosisCorrect ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
          )}
          <div>
            {isDiagnosisCorrect
              ? `Correct! '${flaggedSpan}' is the primary bottleneck (${Math.round(((trace.spans.find((s) => s.name === flaggedSpan)?.ms ?? 0) / totalMs) * 100)}% of E2E latency).`
              : `'${flaggedSpan}' is not the main bottleneck here—inspect the span consuming the largest % of total latency.`}
          </div>
        </div>
      )}
    </div>
  );
}
