"use client";

import { useState } from "react";
import { CheckCircle2, Coins, Sliders } from "lucide-react";
import { useProgress } from "@/components/ProgressProvider";

export function Lab51ModelTiering({ lessonId }: { lessonId: string }) {
  const { saveLabState } = useProgress();
  const [dailyRequests, setDailyRequests] = useState(100_000);
  const [fastPct, setFastPct] = useState(70);
  const [balancedPct, setBalancedPct] = useState(20);
  const [cacheHitPct, setCacheHitPct] = useState(25);

  const reasoningPct = Math.max(0, 100 - fastPct - balancedPct);

  // Avg 2000 input + 300 output tokens per request
  const calcMonthly = (f: number, b: number, r: number, cachePct: number) => {
    const effDaily = dailyRequests * (1 - cachePct / 100);
    const fastCost = (effDaily * (f / 100) * (2000 * 0.15 + 300 * 0.6)) / 1_000_000;
    const balCost = (effDaily * (b / 100) * (2000 * 2.5 + 300 * 10.0)) / 1_000_000;
    const reasCost = (effDaily * (r / 100) * (2000 * 15.0 + 300 * 60.0)) / 1_000_000;
    return Math.round((fastCost + balCost + reasCost) * 30);
  };

  const baselineMonthlyUsd = calcMonthly(0, 0, 100, 0);
  const tieredMonthlyUsd = calcMonthly(fastPct, balancedPct, reasoningPct, cacheHitPct);
  const savingsUsd = baselineMonthlyUsd - tieredMonthlyUsd;
  const savingsPct =
    baselineMonthlyUsd > 0 ? Math.round((savingsUsd / baselineMonthlyUsd) * 100) : 0;
  const meetsTarget = savingsPct >= 60;

  const handleSave = async (
    nextFast: number,
    nextBal: number,
    nextCache: number,
    nextDaily: number
  ) => {
    const nextReas = Math.max(0, 100 - nextFast - nextBal);
    const base = Math.round(
      ((nextDaily * (2000 * 15.0 + 300 * 60.0)) / 1_000_000) * 30
    );
    const eff = nextDaily * (1 - nextCache / 100);
    const tiered = Math.round(
      ((eff * (nextFast / 100) * (2000 * 0.15 + 300 * 0.6) +
        eff * (nextBal / 100) * (2000 * 2.5 + 300 * 10.0) +
        eff * (nextReas / 100) * (2000 * 15.0 + 300 * 60.0)) /
        1_000_000) *
        30
    );
    const pct = base > 0 ? Math.round(((base - tiered) / base) * 100) : 0;

    await saveLabState(lessonId, {
      passed: pct >= 60,
      lastInput: { nextDaily, nextFast, nextBal, nextReas, nextCache },
      lastOutput: { base, tiered, savingsPct: pct },
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-slate-800 bg-[#090d16] p-4 space-y-3 text-xs">
        <div className="flex items-center gap-2 font-semibold text-white">
          <Sliders className="h-3.5 w-3.5 text-cyan-400" />
          Model Tiering &amp; Cache Simulator
        </div>

        <div>
          <div className="flex justify-between mb-1">
            <span className="text-slate-400">Daily Requests</span>
            <span className="font-mono text-cyan-300">{dailyRequests.toLocaleString()}/day</span>
          </div>
          <input
            type="range"
            min="10000"
            max="250000"
            step="10000"
            value={dailyRequests}
            onChange={(e) => {
              const v = Number(e.target.value);
              setDailyRequests(v);
              handleSave(fastPct, balancedPct, cacheHitPct, v);
            }}
            className="w-full"
          />
        </div>

        <div>
          <div className="flex justify-between mb-1">
            <span className="text-slate-400">Fast / Cheap Tier ($0.15/1M in)</span>
            <span className="font-mono text-emerald-300">{fastPct}%</span>
          </div>
          <input
            type="range"
            min="0"
            max="95"
            step="5"
            value={fastPct}
            onChange={(e) => {
              const v = Number(e.target.value);
              const clampedBal = Math.min(balancedPct, 100 - v);
              setFastPct(v);
              setBalancedPct(clampedBal);
              handleSave(v, clampedBal, cacheHitPct, dailyRequests);
            }}
            className="w-full"
          />
        </div>

        <div>
          <div className="flex justify-between mb-1">
            <span className="text-slate-400">Balanced Tier ($2.50/1M in)</span>
            <span className="font-mono text-cyan-300">{balancedPct}%</span>
          </div>
          <input
            type="range"
            min="0"
            max={100 - fastPct}
            step="5"
            value={balancedPct}
            onChange={(e) => {
              const v = Number(e.target.value);
              setBalancedPct(v);
              handleSave(fastPct, v, cacheHitPct, dailyRequests);
            }}
            className="w-full"
          />
        </div>

        <div className="flex justify-between font-mono text-[11px] rounded border border-slate-800 bg-[#0f1624] px-2.5 py-1.5">
          <span className="text-slate-400">Reasoning Tier (Remainder):</span>
          <span className="text-amber-300">{reasoningPct}%</span>
        </div>

        <div>
          <div className="flex justify-between mb-1">
            <span className="text-slate-400">Response Cache Hit Rate</span>
            <span className="font-mono text-cyan-300">{cacheHitPct}%</span>
          </div>
          <input
            type="range"
            min="0"
            max="60"
            step="5"
            value={cacheHitPct}
            onChange={(e) => {
              const v = Number(e.target.value);
              setCacheHitPct(v);
              handleSave(fastPct, balancedPct, v, dailyRequests);
            }}
            className="w-full"
          />
        </div>
      </div>

      {/* Cost Comparison */}
      <div
        className={`rounded-lg border p-4 space-y-2 text-xs ${
          meetsTarget
            ? "border-emerald-500/40 bg-emerald-950/20"
            : "border-amber-500/40 bg-amber-950/20"
        }`}
      >
        <div className="flex items-center justify-between font-semibold text-white">
          <span className="flex items-center gap-1.5">
            <Coins className="h-4 w-4 text-cyan-400" />
            Monthly Cost Projection
          </span>
          {meetsTarget && (
            <span className="inline-flex items-center gap-1 font-mono text-[11px] text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" /> &gt;= 60% SAVINGS TARGET MET
            </span>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2 font-mono">
          <div className="rounded border border-slate-800 bg-[#090d16] p-2">
            <div className="text-[10px] text-slate-500">100% REASONING</div>
            <div className="text-sm font-bold text-rose-300">
              ${baselineMonthlyUsd.toLocaleString()}/mo
            </div>
          </div>
          <div className="rounded border border-slate-800 bg-[#090d16] p-2">
            <div className="text-[10px] text-slate-500">TIERED + CACHED</div>
            <div className="text-sm font-bold text-emerald-300">
              ${tieredMonthlyUsd.toLocaleString()}/mo
            </div>
          </div>
          <div className="rounded border border-slate-800 bg-[#090d16] p-2">
            <div className="text-[10px] text-slate-500">SAVINGS</div>
            <div className="text-sm font-bold text-cyan-300">{savingsPct}%</div>
          </div>
        </div>
      </div>
    </div>
  );
}
