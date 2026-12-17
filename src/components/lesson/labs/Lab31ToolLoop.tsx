"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, Play, RotateCcw, StepForward } from "lucide-react";
import { useProgress } from "@/components/ProgressProvider";

type LoopScenarioId = "happy" | "429" | "timeout" | "max_iter";

interface TraceStep {
  iter: number;
  phase: string;
  tool?: string;
  status: "OK" | "ERROR" | "HALTED" | "COMPLETED";
  detail: string;
  durationMs: number;
}

const SCENARIOS: Record<
  LoopScenarioId,
  { label: string; description: string }
> = {
  happy: {
    label: "1. Happy Path (2 tools)",
    description: "Fetches order -> checks carrier -> emits final answer in 2 iterations.",
  },
  "429": {
    label: "2. HTTP 429 Rate Limit",
    description: "Carrier API returns 429 with retryable: false; orchestrator halts immediately.",
  },
  timeout: {
    label: "3. Per-Tool 3s Timeout",
    description: "CRM hangs > perToolTimeoutMs; AbortController cancels and escalates.",
  },
  max_iter: {
    label: "4. Unconverged Loop Guard",
    description: "Model keeps requesting searches until maxIterations halts execution.",
  },
};

function buildTrace(scenario: LoopScenarioId, maxIterations: number, perToolMs: number): TraceStep[] {
  if (scenario === "happy") {
    const happySteps: TraceStep[] = [
      { iter: 1, phase: "TOOL_EXEC", tool: "lookup_order(ORD-991)", status: "OK", detail: "Found order total $140.00", durationMs: 120 },
      { iter: 2, phase: "TOOL_EXEC", tool: "get_shipment(SHP-44)", status: "OK", detail: "Status: DELIVERED", durationMs: 185 },
      { iter: 2, phase: "MODEL_FINAL", status: "COMPLETED", detail: "Final answer emitted within bounds.", durationMs: 310 },
    ];
    return happySteps.slice(0, maxIterations + 1);
  }
  if (scenario === "429") {
    return [
      { iter: 1, phase: "TOOL_EXEC", tool: "lookup_order(ORD-991)", status: "OK", detail: "Found order ORD-991", durationMs: 110 },
      {
        iter: 2,
        phase: "TOOL_EXEC",
        tool: "get_carrier_tracking(TRK-12)",
        status: "ERROR",
        detail: "{ ok: false, code: 'HTTP_429', retryable: false, retry_after: 45 }",
        durationMs: 95,
      },
      {
        iter: 2,
        phase: "ORCHESTRATOR_HALT",
        status: "HALTED",
        detail: "Halted synchronous loop on retryable: false; enqueued async retry.",
        durationMs: 1,
      },
    ];
  }
  if (scenario === "timeout") {
    return [
      {
        iter: 1,
        phase: "TOOL_EXEC",
        tool: "query_legacy_crm(CUST-88)",
        status: "ERROR",
        detail: `AbortController aborted after ${perToolMs}ms (UPSTREAM_TIMEOUT)`,
        durationMs: perToolMs,
      },
      {
        iter: 1,
        phase: "ORCHESTRATOR_HALT",
        status: "HALTED",
        detail: "Escaped slow socket cleanly; returned fallback message.",
        durationMs: 1,
      },
    ];
  }

  const steps: TraceStep[] = [];
  for (let i = 1; i <= maxIterations; i++) {
    steps.push({
      iter: i,
      phase: "TOOL_EXEC",
      tool: `search_docs(attempt=${i})`,
      status: "OK",
      detail: "Returned partial docs; model requests another search.",
      durationMs: 240,
    });
  }
  steps.push({
    iter: maxIterations,
    phase: "BOUNDS_GUARD",
    status: "HALTED",
    detail: `MAX_ITERATIONS_REACHED (${maxIterations}); loop terminated safely.`,
    durationMs: 1,
  });
  return steps;
}

export function Lab31ToolLoop({ lessonId }: { lessonId: string }) {
  const { saveLabState } = useProgress();
  const [scenario, setScenario] = useState<LoopScenarioId>("429");
  const [maxIterations, setMaxIterations] = useState(4);
  const [perToolMs, setPerToolMs] = useState(3000);
  const [visibleCount, setVisibleCount] = useState(0);

  const fullTrace = buildTrace(scenario, maxIterations, perToolMs);
  const shownTrace = fullTrace.slice(0, visibleCount);
  const isFinished = visibleCount >= fullTrace.length;

  const persist = async (nextCount: number, sc: LoopScenarioId) => {
    const trace = buildTrace(sc, maxIterations, perToolMs);
    if (nextCount >= trace.length) {
      await saveLabState(lessonId, {
        passed: true,
        lastInput: { scenario: sc, maxIterations, perToolMs },
        lastOutput: { finalStatus: trace[trace.length - 1]?.status, steps: trace.length },
        updatedAt: new Date().toISOString(),
      });
    }
  };

  const handleStep = async () => {
    const next = Math.min(fullTrace.length, visibleCount + 1);
    setVisibleCount(next);
    await persist(next, scenario);
  };

  const handleRunAll = async () => {
    setVisibleCount(fullTrace.length);
    await persist(fullTrace.length, scenario);
  };

  const totalMs = shownTrace.reduce((s, t) => s + t.durationMs, 0);

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-slate-800 bg-[#090d16] p-4 space-y-3 text-xs">
        <div className="font-semibold text-white">Bounded State Machine Config</div>

        <div className="grid grid-cols-2 gap-2">
          {(Object.entries(SCENARIOS) as Array<[LoopScenarioId, { label: string; description: string }]>).map(
            ([id, info]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setScenario(id);
                  setVisibleCount(0);
                }}
                className={`rounded-md border px-2.5 py-2 text-left transition-colors ${
                  scenario === id
                    ? "border-cyan-500/50 bg-cyan-500/10 text-cyan-200"
                    : "border-slate-800 bg-[#0f1624] text-slate-300 hover:border-slate-600"
                }`}
              >
                {info.label}
              </button>
            )
          )}
        </div>

        <p className="text-[11px] text-slate-400">{SCENARIOS[scenario].description}</p>

        <div className="grid grid-cols-2 gap-3 pt-1">
          <div>
            <div className="flex justify-between mb-1">
              <span className="text-slate-400">maxIterations</span>
              <span className="font-mono text-cyan-300">{maxIterations}</span>
            </div>
            <input
              type="range"
              min="2"
              max="6"
              value={maxIterations}
              onChange={(e) => {
                setMaxIterations(Number(e.target.value));
                setVisibleCount(0);
              }}
              className="w-full"
            />
          </div>
          <div>
            <div className="flex justify-between mb-1">
              <span className="text-slate-400">perToolTimeoutMs</span>
              <span className="font-mono text-cyan-300">{perToolMs}ms</span>
            </div>
            <input
              type="range"
              min="1000"
              max="5000"
              step="500"
              value={perToolMs}
              onChange={(e) => {
                setPerToolMs(Number(e.target.value));
                setVisibleCount(0);
              }}
              className="w-full"
            />
          </div>
        </div>

        <div className="flex gap-2 pt-1">
          <button
            type="button"
            onClick={handleStep}
            disabled={isFinished}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-3 py-2 font-medium text-slate-200 hover:border-cyan-500/50 disabled:opacity-40"
          >
            <StepForward className="h-3.5 w-3.5" />
            Step
          </button>
          <button
            type="button"
            onClick={handleRunAll}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md bg-cyan-500 px-3 py-2 font-semibold text-slate-950 hover:bg-cyan-400"
          >
            <Play className="h-3.5 w-3.5" />
            Run to Exit
          </button>
          <button
            type="button"
            onClick={() => setVisibleCount(0)}
            aria-label="Reset trace"
            className="rounded-md border border-slate-700 bg-slate-900 px-2.5 py-2 text-slate-400 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {shownTrace.length > 0 && (
        <div className="space-y-2">
          <div className="flex justify-between font-mono text-[11px] text-slate-400">
            <span>EXECUTION TRACE ({shownTrace.length}/{fullTrace.length} steps)</span>
            <span>Elapsed: {totalMs}ms</span>
          </div>
          {shownTrace.map((step, idx) => (
            <div
              key={idx}
              className={`rounded-lg border p-3 text-xs ${
                step.status === "COMPLETED"
                  ? "border-emerald-500/40 bg-emerald-950/20"
                  : step.status === "HALTED" || step.status === "ERROR"
                    ? "border-amber-500/40 bg-amber-950/20"
                    : "border-slate-800 bg-[#090d16]"
              }`}
            >
              <div className="flex items-center justify-between font-mono text-[10px] mb-1">
                <span className="text-cyan-300">
                  ITER {step.iter} · {step.phase} {step.tool ? `· ${step.tool}` : ""}
                </span>
                <span className="flex items-center gap-1 text-slate-300">
                  {step.status === "COMPLETED" && <CheckCircle2 className="h-3 w-3 text-emerald-400" />}
                  {(step.status === "HALTED" || step.status === "ERROR") && (
                    <AlertTriangle className="h-3 w-3 text-amber-400" />
                  )}
                  {step.status} ({step.durationMs}ms)
                </span>
              </div>
              <div className="font-mono text-[11px] text-slate-200">{step.detail}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
