"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, Play, Sliders, Sparkles, XCircle } from "lucide-react";
import { useProgress } from "@/components/ProgressProvider";

const PRESETS: Record<string, { label: string; text: string }> = {
  json: {
    label: "JSON Extraction",
    text: `Extract billing intent as JSON: {"invoice_id":"INV-4092","customer":"Acme Logistics","issue":"Duplicate charge of $420.00 on 2026-12-10"}`,
  },
  uuids: {
    label: "Numeric / UUIDs",
    text: `Reconcile tx_849201938471, tx_992019482710, uuid=550e8400-e29b-41d4-a716-446655440000 against ledger batch #904812.`,
  },
  multilingual: {
    label: "Multilingual + Code",
    text: `請求書番号 INV-8812 の確認をお願いします。const status = parseFloat("420.50") * 100; // cents`,
  },
};

const TOKEN_COLORS = [
  "bg-cyan-500/15 text-cyan-200 border-cyan-500/30",
  "bg-violet-500/15 text-violet-200 border-violet-500/30",
  "bg-emerald-500/15 text-emerald-200 border-emerald-500/30",
  "bg-amber-500/15 text-amber-200 border-amber-500/30",
];

function tokenizeBpeApprox(text: string): string[] {
  if (!text) return [];
  // Models BPE-like splitting: leading-space words, 2-3 digit number chunks, punctuation, non-ASCII chars
  const rawChunks = text.match(/ ?[A-Za-z]+|[0-9]{1,3}|[^\x00-\x7F]|\s+|./g) ?? [];
  const tokens: string[] = [];
  for (const chunk of rawChunks) {
    if (/^ ?[A-Za-z]{8,}$/.test(chunk)) {
      tokens.push(chunk.slice(0, Math.ceil(chunk.length / 2)));
      tokens.push(chunk.slice(Math.ceil(chunk.length / 2)));
    } else {
      tokens.push(chunk);
    }
  }
  return tokens;
}

interface SimSample {
  index: number;
  text: string;
  validJson: boolean;
  parseError?: string;
  entropyScore: number;
}

export function Lab11TokenSampling({ lessonId }: { lessonId: string }) {
  const { saveLabState } = useProgress();
  const [inputText, setInputText] = useState(PRESETS.json.text);
  const [temperature, setTemperature] = useState(0.0);
  const [topP, setTopP] = useState(1.0);
  const [isRunning, setIsRunning] = useState(false);
  const [simResult, setSimResult] = useState<{
    provider: string;
    model: string;
    outputs: SimSample[];
  } | null>(null);

  const tokens = useMemo(() => tokenizeBpeApprox(inputText), [inputText]);
  const charCount = inputText.length;
  const ratio = tokens.length > 0 ? (charCount / tokens.length).toFixed(2) : "0.00";

  // Budget math against a 16k window
  const windowLimit = 16384;
  const fixedSystemAndRag = 4000;
  const reservedOutput = 2048;
  const totalBudgetUsed = fixedSystemAndRag + tokens.length + reservedOutput;
  const budgetPct = Math.min(100, Math.round((totalBudgetUsed / windowLimit) * 100));

  const handleRunSimulation = async () => {
    setIsRunning(true);
    try {
      const res = await fetch("/api/llm/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: inputText,
          systemPrompt: "Return valid JSON only.",
          temperature,
          topP,
          samples: 5,
        }),
      });
      const data = await res.json();
      setSimResult(data);

      const passCount = (data.outputs as SimSample[]).filter((o) => o.validJson).length;
      await saveLabState(lessonId, {
        passed: passCount === 5,
        lastInput: { temperature, topP, tokenCount: tokens.length },
        lastOutput: { passCount, total: data.outputs.length },
        updatedAt: new Date().toISOString(),
      });
    } finally {
      setIsRunning(false);
    }
  };

  const validJsonCount = simResult
    ? simResult.outputs.filter((o) => o.validJson).length
    : 0;

  return (
    <div className="space-y-5">
      {/* Part 1: Live Token Estimator */}
      <div className="rounded-lg border border-slate-800 bg-[#090d16] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
            1. Live BPE Token Estimator
          </div>
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(PRESETS).map(([key, preset]) => (
              <button
                key={key}
                type="button"
                onClick={() => setInputText(preset.text)}
                className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-[11px] text-slate-300 hover:border-cyan-500/50 hover:text-white"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <textarea
          rows={3}
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          aria-label="Prompt text for token estimation"
          className="w-full rounded-md border border-slate-700 bg-[#0f1624] p-2.5 font-mono text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
        />

        {/* Token Metrics */}
        <div className="grid grid-cols-3 gap-2 font-mono text-xs">
          <div className="rounded border border-slate-800 bg-[#0f1624] p-2">
            <div className="text-[10px] text-slate-500">TOKENS</div>
            <div className="text-sm font-bold text-cyan-300">{tokens.length}</div>
          </div>
          <div className="rounded border border-slate-800 bg-[#0f1624] p-2">
            <div className="text-[10px] text-slate-500">CHARS / TOKEN</div>
            <div className="text-sm font-bold text-white">{ratio}</div>
          </div>
          <div className="rounded border border-slate-800 bg-[#0f1624] p-2">
            <div className="text-[10px] text-slate-500">10K CALLS (MINI)</div>
            <div className="text-sm font-bold text-emerald-300">
              ${((tokens.length * 10_000 * 0.15) / 1_000_000).toFixed(2)}
            </div>
          </div>
        </div>

        {/* Subword Visualization */}
        <div>
          <div className="mb-1.5 text-[11px] text-slate-400">
            Subword Token Boundaries ({tokens.length} tokens):
          </div>
          <div className="flex flex-wrap gap-1 rounded-md border border-slate-800 bg-[#0d1320] p-2.5 max-h-32 overflow-y-auto">
            {tokens.slice(0, 80).map((tok, idx) => (
              <span
                key={idx}
                className={`rounded border px-1 py-0.5 font-mono text-[11px] whitespace-pre ${
                  TOKEN_COLORS[idx % TOKEN_COLORS.length]
                }`}
              >
                {tok === " " ? "·" : tok}
              </span>
            ))}
          </div>
        </div>

        {/* Context Budget Meter */}
        <div className="space-y-1">
          <div className="flex justify-between font-mono text-[10px] text-slate-400">
            <span>16k Context Budget (System+RAG 4k + Input {tokens.length} + Out 2k)</span>
            <span>{budgetPct}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className={`h-full transition-all ${
                budgetPct > 90 ? "bg-rose-500" : "bg-cyan-400"
              }`}
              style={{ width: `${budgetPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Part 2: Sampling Variance Simulator */}
      <div className="rounded-lg border border-slate-800 bg-[#090d16] p-4 space-y-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-white">
          <Sliders className="h-3.5 w-3.5 text-cyan-400" />
          2. Temperature &amp; Top-P Variance Simulator
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <div className="flex justify-between text-xs mb-1">
              <label htmlFor="temp-slider" className="text-slate-300">
                Temperature
              </label>
              <span className="font-mono text-cyan-300">{temperature.toFixed(1)}</span>
            </div>
            <input
              id="temp-slider"
              type="range"
              min="0"
              max="1.5"
              step="0.1"
              value={temperature}
              onChange={(e) => setTemperature(parseFloat(e.target.value))}
              className="w-full"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <label htmlFor="topp-slider" className="text-slate-300">
                Top-P (Nucleus)
              </label>
              <span className="font-mono text-cyan-300">{topP.toFixed(2)}</span>
            </div>
            <input
              id="topp-slider"
              type="range"
              min="0.1"
              max="1.0"
              step="0.05"
              value={topP}
              onChange={(e) => setTopP(parseFloat(e.target.value))}
              className="w-full"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={handleRunSimulation}
          disabled={isRunning}
          className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50 transition-colors"
        >
          <Play className="h-3.5 w-3.5" />
          {isRunning ? "Sampling 5 completions..." : "Run 5 Parallel Samples"}
        </button>

        {simResult && (
          <div className="space-y-2.5 pt-2">
            <div className="flex items-center justify-between font-mono text-[11px]">
              <span className="text-slate-400">
                Adapter: <strong className="text-slate-200">{simResult.provider}</strong>
              </span>
              <span
                className={
                  validJsonCount === 5 ? "text-emerald-400" : "text-amber-400"
                }
              >
                JSON.parse() Pass Rate: {validJsonCount}/5 (
                {Math.round((validJsonCount / 5) * 100)}%)
              </span>
            </div>

            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {simResult.outputs.map((sample) => (
                <div
                  key={sample.index}
                  className={`rounded-md border p-2.5 text-xs ${
                    sample.validJson
                      ? "border-emerald-500/30 bg-emerald-950/15"
                      : "border-rose-500/30 bg-rose-950/15"
                  }`}
                >
                  <div className="flex items-center justify-between font-mono text-[10px] mb-1">
                    <span className="text-slate-400">Sample #{sample.index}</span>
                    <span className="flex items-center gap-1">
                      {sample.validJson ? (
                        <>
                          <CheckCircle2 className="h-3 w-3 text-emerald-400" />
                          <span className="text-emerald-300">VALID JSON</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="h-3 w-3 text-rose-400" />
                          <span className="text-rose-300">PARSE ERROR</span>
                        </>
                      )}
                    </span>
                  </div>
                  <pre className="overflow-x-auto font-mono text-[11px] text-slate-200 whitespace-pre-wrap">
                    {sample.text}
                  </pre>
                  {sample.parseError && (
                    <div className="mt-1 font-mono text-[10px] text-rose-300">
                      {sample.parseError}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
