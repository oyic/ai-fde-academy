"use client";

import { useState } from "react";
import { CheckCircle2, FileText, Save } from "lucide-react";
import { useProgress } from "@/components/ProgressProvider";

interface DossierForm {
  title: string;
  actor: string;
  trigger: string;
  dataSources: string;
  targetSink: string;
  failureCost: string;
  slaLatencyMs: number;
  baselineAccuracyPct: number;
  baselineAhtMin: number;
  monthlyVolume: number;
  pilotScope: string;
}

const DOSSIER_TEMPLATES: Record<string, DossierForm> = {
  ap: {
    title: "AP Invoice Reconciliation (North America)",
    actor: "Accounts Payable Specialist (Team of 4)",
    trigger: "Supplier PDF arrives in ap-invoices@client.com inbox",
    dataSources: "Gmail IMAP + NetSuite Vendor Master + PO Staging Table",
    targetSink: "NetSuite Draft Bill (HITL approval for variance > $0)",
    failureCost: "High ($5k+ duplicate payment if posted unverified; low in Draft mode)",
    slaLatencyMs: 3500,
    baselineAccuracyPct: 94,
    baselineAhtMin: 6.5,
    monthlyVolume: 4800,
    pilotScope:
      "3-week pilot on US USD invoices only. Exit criteria: >=95% field accuracy on 200 golden PDFs, p95 < 3.5s, AHT <= 2.0m.",
  },
  support: {
    title: "Tier-2 Billing Support Triage",
    actor: "Tier-2 Billing Ops Specialist",
    trigger: "Zendesk ticket tagged 'billing' created",
    dataSources: "Zendesk Ticket Body + Stripe Customer Invoices (read-only)",
    targetSink: "Zendesk Internal Note Draft + Category Tag",
    failureCost: "Low (2 min re-route on wrong tag; zero customer-facing auto-sends)",
    slaLatencyMs: 2000,
    baselineAccuracyPct: 88,
    baselineAhtMin: 4.5,
    monthlyVolume: 12000,
    pilotScope:
      "Shadow-mode triage + draft internal note for 2 queues. Exit criteria: >=90% routing accuracy, 50% AHT drop.",
  },
};

export function Lab13WorkflowDossier({ lessonId }: { lessonId: string }) {
  const { upsertArtifact, saveLabState } = useProgress();
  const [form, setForm] = useState<DossierForm>(DOSSIER_TEMPLATES.ap);
  const [savedSuccess, setSavedSuccess] = useState(false);

  const updateField = <K extends keyof DossierForm>(key: K, value: DossierForm[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setSavedSuccess(false);
  };

  const completenessChecks = [
    form.title.trim().length > 3,
    form.actor.trim().length > 2,
    form.trigger.trim().length > 4,
    form.dataSources.trim().length > 4,
    form.failureCost.trim().length > 4,
    form.slaLatencyMs > 0,
    form.pilotScope.trim().length > 15,
  ];
  const completenessScore = Math.round(
    (completenessChecks.filter(Boolean).length / completenessChecks.length) * 100
  );

  const monthlyHoursSaved = Math.round(
    (form.monthlyVolume * form.baselineAhtMin * 0.6) / 60
  );

  const handleSaveDossier = async () => {
    const now = new Date().toISOString();
    const id = `dossier-${form.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 32)}`;

    await upsertArtifact({
      id,
      type: "workflow-dossier",
      lessonId,
      title: form.title || "Untitled Workflow Dossier",
      summary: `${form.actor} · ${form.monthlyVolume.toLocaleString()}/mo · p95 <= ${form.slaLatencyMs}ms`,
      data: {
        ...form,
        estimatedMonthlyHoursSaved: monthlyHoursSaved,
        completenessScore,
      },
      createdAt: now,
      updatedAt: now,
    });

    await saveLabState(lessonId, {
      passed: completenessScore >= 85,
      lastInput: form,
      lastOutput: { artifactId: id, completenessScore, monthlyHoursSaved },
      updatedAt: now,
    });

    setSavedSuccess(true);
  };

  return (
    <div className="space-y-4">
      {/* Template Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#090d16] p-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-white">
          <FileText className="h-3.5 w-3.5 text-cyan-400" />
          1-Page Workflow Dossier
        </div>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setForm(DOSSIER_TEMPLATES.ap)}
            className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-300 hover:border-cyan-500/50"
          >
            AP Invoice
          </button>
          <button
            type="button"
            onClick={() => setForm(DOSSIER_TEMPLATES.support)}
            className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-300 hover:border-cyan-500/50"
          >
            Support Triage
          </button>
        </div>
      </div>

      {/* Form Fields */}
      <div className="rounded-lg border border-slate-800 bg-[#090d16] p-4 space-y-3 text-xs">
        <div>
          <label className="block text-slate-400 mb-1">Workflow Title</label>
          <input
            type="text"
            value={form.title}
            onChange={(e) => updateField("title", e.target.value)}
            className="w-full rounded border border-slate-700 bg-[#0f1624] px-2.5 py-1.5 text-slate-200 focus:border-cyan-500 focus:outline-none"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-slate-400 mb-1">Primary Actor</label>
            <input
              type="text"
              value={form.actor}
              onChange={(e) => updateField("actor", e.target.value)}
              className="w-full rounded border border-slate-700 bg-[#0f1624] px-2.5 py-1.5 text-slate-200 focus:border-cyan-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-slate-400 mb-1">Trigger</label>
            <input
              type="text"
              value={form.trigger}
              onChange={(e) => updateField("trigger", e.target.value)}
              className="w-full rounded border border-slate-700 bg-[#0f1624] px-2.5 py-1.5 text-slate-200 focus:border-cyan-500 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-slate-400 mb-1">Data Sources &amp; Target Sink</label>
          <input
            type="text"
            value={form.dataSources}
            onChange={(e) => updateField("dataSources", e.target.value)}
            className="w-full rounded border border-slate-700 bg-[#0f1624] px-2.5 py-1.5 text-slate-200 focus:border-cyan-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-slate-400 mb-1">Failure Cost / Blast Radius</label>
          <input
            type="text"
            value={form.failureCost}
            onChange={(e) => updateField("failureCost", e.target.value)}
            className="w-full rounded border border-slate-700 bg-[#0f1624] px-2.5 py-1.5 text-slate-200 focus:border-cyan-500 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="block text-slate-400 mb-1">p95 SLA (ms)</label>
            <input
              type="number"
              value={form.slaLatencyMs}
              onChange={(e) => updateField("slaLatencyMs", Number(e.target.value))}
              className="w-full rounded border border-slate-700 bg-[#0f1624] px-2 py-1.5 font-mono text-slate-200"
            />
          </div>
          <div>
            <label className="block text-slate-400 mb-1">AHT (min)</label>
            <input
              type="number"
              step="0.5"
              value={form.baselineAhtMin}
              onChange={(e) => updateField("baselineAhtMin", Number(e.target.value))}
              className="w-full rounded border border-slate-700 bg-[#0f1624] px-2 py-1.5 font-mono text-slate-200"
            />
          </div>
          <div>
            <label className="block text-slate-400 mb-1">Vol / mo</label>
            <input
              type="number"
              value={form.monthlyVolume}
              onChange={(e) => updateField("monthlyVolume", Number(e.target.value))}
              className="w-full rounded border border-slate-700 bg-[#0f1624] px-2 py-1.5 font-mono text-slate-200"
            />
          </div>
        </div>

        <div>
          <label className="block text-slate-400 mb-1">
            Bounded Pilot Scope &amp; Exit Criteria
          </label>
          <textarea
            rows={2}
            value={form.pilotScope}
            onChange={(e) => updateField("pilotScope", e.target.value)}
            className="w-full rounded border border-slate-700 bg-[#0f1624] p-2 text-slate-200 focus:border-cyan-500 focus:outline-none"
          />
        </div>

        {/* Metrics & Save */}
        <div className="flex items-center justify-between rounded border border-slate-800 bg-[#0d1320] px-3 py-2 font-mono text-[11px]">
          <span className="text-slate-400">
            Dossier Completeness:{" "}
            <strong className="text-cyan-300">{completenessScore}%</strong>
          </span>
          <span className="text-emerald-300">
            Est. {monthlyHoursSaved.toLocaleString()} hrs/mo saved
          </span>
        </div>

        <button
          type="button"
          onClick={handleSaveDossier}
          className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 transition-colors"
        >
          <Save className="h-3.5 w-3.5" />
          Save Workflow Dossier to Dashboard
        </button>

        {savedSuccess && (
          <div className="flex items-center gap-2 rounded border border-emerald-500/40 bg-emerald-950/20 px-3 py-2 text-xs text-emerald-200">
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
            <span>
              Saved to <code>./data/progress.json</code> — visible on the top-level Dashboard.
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
