"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, Layers, Search, XCircle } from "lucide-react";
import { useProgress } from "@/components/ProgressProvider";

const SAMPLE_DOC = `# Hardware & Gateway Runbook

## Power Specs: SKU-4490-X1
Standard controller unit. Max input voltage: 24V DC. Nominal draw: 1.8A.

## Power Specs: SKU-4490-X2
High-density industrial controller. Max input voltage: 48V DC. Requires thermal pad revision B and 3.2A fuse.

## Error Codes: ERR_BUS_904
Symptom: CAN bus frame drop during peak telemetry bursts.
Resolution: Reset bus terminator dip-switch #3, then run \`fw-ctl --flush-ring\`.

## Escalation Policy: Gateway Timeouts
When a customer reports intermittent upstream gateway timeouts or slow API responses, collect the last 15 minutes of edge logs and escalate to Tier-2 NetOps.`;

type ChunkStrategy = "fixed" | "semantic" | "header";
type SearchMode = "vector" | "bm25" | "hybrid";

interface DocChunk {
  id: string;
  title: string;
  text: string;
  targetTag?: string;
}

const QUERIES = [
  { id: "sku", label: "Exact SKU: SKU-4490-X2 voltage", query: "What is the voltage limit for SKU-4490-X2?", expectedTag: "SKU-4490-X2" },
  { id: "err", label: "Error Code: ERR_BUS_904 fix", query: "How do I fix ERR_BUS_904?", expectedTag: "ERR_BUS_904" },
  { id: "sem", label: "Semantic: API slow/timeouts", query: "Customer says the gateway is timing out", expectedTag: "TIMEOUT" },
];

function buildChunks(strategy: ChunkStrategy): DocChunk[] {
  if (strategy === "fixed") {
    const size = 155;
    const chunks: DocChunk[] = [];
    for (let i = 0; i < SAMPLE_DOC.length; i += size) {
      const slice = SAMPLE_DOC.slice(i, i + size);
      chunks.push({
        id: `fixed-${chunks.length + 1}`,
        title: `Fixed Slice #${chunks.length + 1}`,
        text: slice,
        targetTag: slice.includes("48V DC")
          ? "SKU-4490-X2"
          : slice.includes("fw-ctl")
            ? "ERR_BUS_904"
            : slice.includes("Tier-2 NetOps")
              ? "TIMEOUT"
              : undefined,
      });
    }
    return chunks;
  }

  if (strategy === "semantic") {
    // Groups adjacent sections that share hardware/power vocabulary
    return [
      {
        id: "sem-1",
        title: "Semantic Group 1 (Power Specs X1 + X2)",
        text: "Power Specs SKU-4490-X1 (24V DC, 1.8A) and SKU-4490-X2 (48V DC, thermal pad rev B, 3.2A fuse).",
        targetTag: "SKU-4490-X2",
      },
      {
        id: "sem-2",
        title: "Semantic Group 2 (Errors & Escalation)",
        text: "ERR_BUS_904 CAN bus frame drop: reset terminator #3 and run fw-ctl --flush-ring. Gateway timeouts: collect 15m edge logs and escalate to Tier-2 NetOps.",
        targetTag: "ERR_BUS_904",
      },
    ];
  }

  // Markdown-header + breadcrumb
  return [
    {
      id: "hdr-1",
      title: "Hardware & Gateway Runbook > Power Specs: SKU-4490-X1",
      text: "[Runbook > Power Specs: SKU-4490-X1] Standard controller unit. Max input voltage: 24V DC. Nominal draw: 1.8A.",
    },
    {
      id: "hdr-2",
      title: "Hardware & Gateway Runbook > Power Specs: SKU-4490-X2",
      text: "[Runbook > Power Specs: SKU-4490-X2] High-density industrial controller. Max input voltage: 48V DC. Requires thermal pad revision B and 3.2A fuse.",
      targetTag: "SKU-4490-X2",
    },
    {
      id: "hdr-3",
      title: "Hardware & Gateway Runbook > Error Codes: ERR_BUS_904",
      text: "[Runbook > Error Codes: ERR_BUS_904] Symptom: CAN bus frame drop. Resolution: Reset bus terminator dip-switch #3, then run fw-ctl --flush-ring.",
      targetTag: "ERR_BUS_904",
    },
    {
      id: "hdr-4",
      title: "Hardware & Gateway Runbook > Escalation Policy: Gateway Timeouts",
      text: "[Runbook > Escalation Policy] When a customer reports intermittent upstream gateway timeouts or slow API responses, collect 15m edge logs and escalate to Tier-2 NetOps.",
      targetTag: "TIMEOUT",
    },
  ];
}

function scoreChunks(chunks: DocChunk[], query: string, mode: SearchMode) {
  const qLower = query.toLowerCase();
  const terms = qLower.split(/[^a-z0-9_]+/).filter((t) => t.length > 2);

  const scored = chunks.map((chunk) => {
    const cLower = chunk.text.toLowerCase();
    // Deterministic lexical BM25-like overlap (boosts exact codes like sku-4490-x2 / err_bus_904)
    let bm25 = 0;
    for (const term of terms) {
      if (cLower.includes(term)) {
        bm25 += /[_0-9]/.test(term) ? 4.5 : 1.2;
      }
    }

    // Deterministic semantic similarity approximation
    let vector = 0.35;
    if (qLower.includes("voltage") && cLower.includes("voltage")) vector += 0.45;
    if (qLower.includes("x2") && cLower.includes("x1")) vector += 0.12; // dense vector blurs X1 vs X2
    if (qLower.includes("timing out") && cLower.includes("timeouts")) vector += 0.52;
    if (qLower.includes("err_bus") && cLower.includes("bus")) vector += 0.32;

    return { chunk, bm25, vector };
  });

  const vectorRanked = [...scored]
    .sort((a, b) => b.vector - a.vector)
    .map((item, idx) => ({ id: item.chunk.id, rank: idx + 1 }));
  const bm25Ranked = [...scored]
    .sort((a, b) => b.bm25 - a.bm25)
    .map((item, idx) => ({ id: item.chunk.id, rank: idx + 1 }));

  const vRankMap = new Map(vectorRanked.map((r) => [r.id, r.rank]));
  const bRankMap = new Map(bm25Ranked.map((r) => [r.id, r.rank]));

  return scored
    .map((item) => {
      const vRank = vRankMap.get(item.chunk.id) ?? 99;
      const bRank = bRankMap.get(item.chunk.id) ?? 99;
      const rrf = 1 / (60 + vRank) + 1 / (60 + bRank);
      const finalScore =
        mode === "vector" ? item.vector : mode === "bm25" ? item.bm25 : rrf;
      return { ...item, finalScore };
    })
    .sort((a, b) => b.finalScore - a.finalScore);
}

export function Lab21ChunkingHybrid({ lessonId }: { lessonId: string }) {
  const { saveLabState } = useProgress();
  const [strategy, setStrategy] = useState<ChunkStrategy>("header");
  const [mode, setMode] = useState<SearchMode>("hybrid");
  const [selectedQueryId, setSelectedQueryId] = useState("sku");

  const activeQuery = QUERIES.find((q) => q.id === selectedQueryId) ?? QUERIES[0];
  const chunks = useMemo(() => buildChunks(strategy), [strategy]);
  const ranked = useMemo(
    () => scoreChunks(chunks, activeQuery.query, mode),
    [chunks, activeQuery.query, mode]
  );

  const topHit = ranked[0];
  const recallAt1 = topHit?.chunk.targetTag === activeQuery.expectedTag;

  const handleRunEval = async (
    nextStrategy: ChunkStrategy,
    nextMode: SearchMode,
    nextQueryId: string
  ) => {
    setStrategy(nextStrategy);
    setMode(nextMode);
    setSelectedQueryId(nextQueryId);
    const q = QUERIES.find((item) => item.id === nextQueryId) ?? QUERIES[0];
    const res = scoreChunks(buildChunks(nextStrategy), q.query, nextMode);
    const hit = res[0]?.chunk.targetTag === q.expectedTag;

    await saveLabState(lessonId, {
      passed: nextStrategy === "header" && nextMode === "hybrid" && hit,
      lastInput: { strategy: nextStrategy, mode: nextMode, queryId: nextQueryId },
      lastOutput: { topChunk: res[0]?.chunk.id, recallAt1: hit },
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-slate-800 bg-[#090d16] p-4 space-y-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-white">
          <Layers className="h-3.5 w-3.5 text-cyan-400" />
          1. Chunking Strategy ({chunks.length} chunks)
        </div>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              ["fixed", "Fixed (155c)"],
              ["semantic", "Semantic"],
              ["header", "MD Header"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => handleRunEval(id, mode, selectedQueryId)}
              className={`rounded-md border px-2 py-1.5 text-xs transition-colors ${
                strategy === id
                  ? "border-cyan-500/50 bg-cyan-500/15 text-cyan-200"
                  : "border-slate-800 bg-[#0f1624] text-slate-300 hover:border-slate-600"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 text-xs font-semibold text-white pt-1">
          <Search className="h-3.5 w-3.5 text-cyan-400" />
          2. Retrieval Mode
        </div>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              ["vector", "Pure Vector"],
              ["bm25", "BM25 Only"],
              ["hybrid", "Hybrid (RRF)"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => handleRunEval(strategy, id, selectedQueryId)}
              className={`rounded-md border px-2 py-1.5 text-xs transition-colors ${
                mode === id
                  ? "border-cyan-500/50 bg-cyan-500/15 text-cyan-200"
                  : "border-slate-800 bg-[#0f1624] text-slate-300 hover:border-slate-600"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="space-y-1.5 pt-1">
          <div className="text-xs font-semibold text-slate-200">3. Test Query</div>
          {QUERIES.map((q) => (
            <button
              key={q.id}
              type="button"
              onClick={() => handleRunEval(strategy, mode, q.id)}
              className={`w-full text-left rounded-md border px-3 py-2 text-xs transition-colors ${
                selectedQueryId === q.id
                  ? "border-cyan-500/50 bg-cyan-500/10 text-cyan-200"
                  : "border-slate-800 bg-[#0f1624] text-slate-300 hover:border-slate-600"
              }`}
            >
              <span className="font-mono text-[10px] text-slate-400 mr-2">
                [{q.label}]
              </span>
              {q.query}
            </button>
          ))}
        </div>
      </div>

      {/* Retrieval Result */}
      <div
        className={`rounded-lg border p-3.5 space-y-2 ${
          recallAt1
            ? "border-emerald-500/40 bg-emerald-950/20"
            : "border-rose-500/40 bg-rose-950/20"
        }`}
      >
        <div className="flex items-center justify-between text-xs font-semibold">
          <span className="text-white">
            Top-1 Retrieval Match ({strategy.toUpperCase()} + {mode.toUpperCase()})
          </span>
          {recallAt1 ? (
            <span className="inline-flex items-center gap-1 font-mono text-[11px] text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" /> RECALL@1 PASS
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 font-mono text-[11px] text-rose-300">
              <XCircle className="h-3.5 w-3.5" /> RECALL@1 MISS
            </span>
          )}
        </div>

        <div className="space-y-2">
          {ranked.slice(0, 3).map((item, idx) => (
            <div
              key={item.chunk.id}
              className="rounded border border-slate-800 bg-[#090d16] p-2.5 text-xs"
            >
              <div className="flex items-center justify-between font-mono text-[10px] text-slate-400 mb-1">
                <span>
                  #{idx + 1} · {item.chunk.title}
                </span>
                <span className="text-cyan-300">
                  score: {item.finalScore.toFixed(3)}
                </span>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                {item.chunk.text}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
