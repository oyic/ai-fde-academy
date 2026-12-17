"use client";

import { useState } from "react";
import { CheckCircle2, FileBarChart2, Save } from "lucide-react";
import { useProgress } from "@/components/ProgressProvider";

export function Lab52PilotReadout({ lessonId }: { lessonId: string }) {
  const { upsertArtifact, saveLabState } = useProgress();
  const [title, setTitle] = useState("AP Invoice Automation — Q4 Pilot Readout");
  const [baselineAcc, setBaselineAcc] = useState(89);
  const [pilotAcc, setPilotAcc] = useState(95.4);
  const [baselineAht, setBaselineAht] = useState(6.5);
  const [pilotAht, setPilotAht] = useState(1.8);
  const [errorRate, setErrorRate] = useState(1.2);
  const [openRisks, setOpenRisks] = useState(
    "Handwritten scanned faxes (6% of volume) still route to HITL review queue."
  );
  const [rollbackPlan, setRollbackPlan] = useState(
    "Toggle `ENABLE_AI_INVOICE_ROUTING=false` in prod config to revert to manual NetSuite queue in < 30s."
  );
  const [savedBanner, setSavedBanner] = useState(false);

  const monthlyVolume = 4800;
  const hourlyLabor = 42;
  const monthlyAiCost = 290;
  const hoursSaved = Math.max(
    0,
    Math.round((monthlyVolume * (baselineAht - pilotAht)) / 60)
  );
  const netAnnualSavings = (hoursSaved * hourlyLabor - monthlyAiCost) * 12;

  const handleSaveReadout = async () => {
    const now = new Date().toISOString();
    const id = `readout-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 32)}`;

    await upsertArtifact({
      id,
      type: "readout",
      lessonId,
      title,
      summary: `Acc: ${baselineAcc}% -> ${pilotAcc}% · AHT: ${baselineAht}m -> ${pilotAht}m · Net $${netAnnualSavings.toLocaleString()}/yr`,
      data: {
        baselineAcc,
        pilotAcc,
        baselineAht,
        pilotAht,
        errorRate,
        hoursSavedMonthly: hoursSaved,
        netAnnualSavingsUsd: netAnnualSavings,
        openRisks,
        rollbackPlan,
      },
      createdAt: now,
      updatedAt: now,
    });

    await saveLabState(lessonId, {
      passed: pilotAcc >= baselineAcc && rollbackPlan.trim().length > 10,
      lastInput: { title, baselineAcc, pilotAcc },
      lastOutput: { netAnnualSavings, hoursSaved },
      updatedAt: now,
    });

    setSavedBanner(true);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-slate-800 bg-[#090d16] p-4 space-y-3 text-xs">
        <div className="flex items-center gap-2 font-semibold text-white">
          <FileBarChart2 className="h-3.5 w-3.5 text-cyan-400" />
          Executive Pilot Readout Builder
        </div>

        <div>
          <label className="block text-slate-400 mb-1">Readout Title</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded border border-slate-700 bg-[#0f1624] px-2.5 py-1.5 text-slate-200"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-slate-400 mb-1">Baseline Accuracy (%)</label>
            <input
              type="number"
              step="0.1"
              value={baselineAcc}
              onChange={(e) => setBaselineAcc(Number(e.target.value))}
              className="w-full rounded border border-slate-700 bg-[#0f1624] px-2 py-1.5 font-mono text-slate-200"
            />
          </div>
          <div>
            <label className="block text-slate-400 mb-1">Pilot Accuracy (%)</label>
            <input
              type="number"
              step="0.1"
              value={pilotAcc}
              onChange={(e) => setPilotAcc(Number(e.target.value))}
              className="w-full rounded border border-slate-700 bg-[#0f1624] px-2 py-1.5 font-mono text-emerald-300"
            />
          </div>
          <div>
            <label className="block text-slate-400 mb-1">Baseline AHT (min)</label>
            <input
              type="number"
              step="0.1"
              value={baselineAht}
              onChange={(e) => setBaselineAht(Number(e.target.value))}
              className="w-full rounded border border-slate-700 bg-[#0f1624] px-2 py-1.5 font-mono text-slate-200"
            />
          </div>
          <div>
            <label className="block text-slate-400 mb-1">Pilot AHT (min)</label>
            <input
              type="number"
              step="0.1"
              value={pilotAht}
              onChange={(e) => setPilotAht(Number(e.target.value))}
              className="w-full rounded border border-slate-700 bg-[#0f1624] px-2 py-1.5 font-mono text-emerald-300"
            />
          </div>
        </div>

        <div>
          <label className="block text-slate-400 mb-1">Error Rate (%)</label>
          <input
            type="number"
            step="0.1"
            value={errorRate}
            onChange={(e) => setErrorRate(Number(e.target.value))}
            className="w-full rounded border border-slate-700 bg-[#0f1624] px-2 py-1.5 font-mono text-slate-200"
          />
        </div>

        <div>
          <label className="block text-slate-400 mb-1">Open Risks</label>
          <textarea
            rows={2}
            value={openRisks}
            onChange={(e) => setOpenRisks(e.target.value)}
            className="w-full rounded border border-slate-700 bg-[#0f1624] p-2 text-slate-200"
          />
        </div>

        <div>
          <label className="block text-slate-400 mb-1">Rollback Plan (&lt;30s RTO)</label>
          <textarea
            rows={2}
            value={rollbackPlan}
            onChange={(e) => setRollbackPlan(e.target.value)}
            className="w-full rounded border border-slate-700 bg-[#0f1624] p-2 text-slate-200"
          />
        </div>

        <div className="flex justify-between rounded border border-slate-800 bg-[#0d1320] px-3 py-2 font-mono text-[11px]">
          <span className="text-slate-400">Saved: {hoursSaved} hrs/mo</span>
          <span className="text-emerald-300">
            Net ROI: ${netAnnualSavings.toLocaleString()}/yr
          </span>
        </div>

        <button
          type="button"
          onClick={handleSaveReadout}
          className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
        >
          <Save className="h-3.5 w-3.5" />
          Save Executive Readout to Dashboard
        </button>

        {savedBanner && (
          <div className="flex items-center gap-2 rounded border border-emerald-500/40 bg-emerald-950/20 px-3 py-2 text-emerald-200">
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
            <span>Saved to ./data/progress.json — visible on Dashboard.</span>
          </div>
        )}
      </div>
    </div>
  );
}
