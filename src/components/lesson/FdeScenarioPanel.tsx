"use client";

import { useState } from "react";
import { CheckCircle2, ClipboardList, Save, ShieldAlert, XCircle } from "lucide-react";
import type { FdeScenario } from "@/types/curriculum";
import { useProgress } from "@/components/ProgressProvider";

export function FdeScenarioPanel({
  lessonId,
  scenario,
}: {
  lessonId: string;
  scenario: FdeScenario;
}) {
  const { progress, saveFdeNote } = useProgress();
  const saved = progress.fdeNotes[lessonId];

  const [draftOptionId, setDraftOptionId] = useState<string | null>(null);
  const [draftNotes, setDraftNotes] = useState<string | null>(null);
  const [savedBanner, setSavedBanner] = useState(false);

  const selectedOptionId = draftOptionId ?? saved?.selectedOptionId ?? "";
  const notes = draftNotes ?? saved?.notes ?? "";

  const activeOption = scenario.options.find((o) => o.id === selectedOptionId);

  const handleSelectOption = async (optionId: string) => {
    setDraftOptionId(optionId);
    const opt = scenario.options.find((o) => o.id === optionId);
    await saveFdeNote(lessonId, {
      selectedOptionId: optionId,
      notes,
      resolved: Boolean(opt?.isRecommended),
      updatedAt: new Date().toISOString(),
    });
  };

  const handleSaveNotes = async () => {
    await saveFdeNote(lessonId, {
      selectedOptionId: selectedOptionId || undefined,
      notes,
      resolved: Boolean(activeOption?.isRecommended),
      updatedAt: new Date().toISOString(),
    });
    setDraftNotes(null);
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 1800);
  };

  return (
    <div className="space-y-4">
      {/* Context Card */}
      <div className="rounded-lg border border-amber-500/30 bg-amber-950/15 p-4 space-y-2">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-300">
          <ShieldAlert className="h-4 w-4" />
          Field Constraint
        </div>
        <h3 className="text-sm font-semibold text-white">{scenario.title}</h3>
        <p className="text-xs leading-relaxed text-slate-300">
          <strong className="text-slate-100">Client Context:</strong> {scenario.clientContext}
        </p>
        <p className="text-xs leading-relaxed text-amber-100/90">
          <strong className="text-amber-300">Messy Reality:</strong> {scenario.messyConstraint}
        </p>
      </div>

      {/* Decision Options */}
      <div className="space-y-2.5">
        <div className="text-xs font-semibold text-slate-200">{scenario.question}</div>
        {scenario.options.map((opt) => {
          const isSelected = selectedOptionId === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleSelectOption(opt.id)}
              className={`w-full text-left rounded-lg border p-3 transition-colors ${
                isSelected
                  ? opt.isRecommended
                    ? "border-emerald-500/60 bg-emerald-950/25"
                    : "border-rose-500/60 bg-rose-950/25"
                  : "border-slate-800 bg-[#090d16] hover:border-slate-600"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-medium text-slate-100">{opt.label}</span>
                {isSelected &&
                  (opt.isRecommended ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                  ) : (
                    <XCircle className="h-4 w-4 shrink-0 text-rose-400" />
                  ))}
              </div>
              <div className="mt-1 font-mono text-[11px] text-slate-400">
                {opt.rationale}
              </div>
              {isSelected && (
                <div
                  className={`mt-2 border-t pt-2 text-xs leading-relaxed ${
                    opt.isRecommended
                      ? "border-emerald-500/30 text-emerald-200"
                      : "border-rose-500/30 text-rose-200"
                  }`}
                >
                  {opt.feedback}
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* FDE Field Checklist */}
      <div className="rounded-lg border border-slate-800 bg-[#090d16] p-3.5">
        <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300">
          <ClipboardList className="h-3.5 w-3.5" />
          FDE Field Checklist
        </div>
        <ul className="mt-2 space-y-1.5 text-xs text-slate-300 list-disc pl-4">
          {scenario.fieldChecklist.map((item, idx) => (
            <li key={idx}>{item}</li>
          ))}
        </ul>
      </div>

      {/* Persistent FDE Field Notes */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label
            htmlFor={`fde-notes-${lessonId}`}
            className="text-xs font-semibold text-slate-200"
          >
            FDE Field Notes (persisted to ./data/progress.json)
          </label>
          {savedBanner && (
            <span className="font-mono text-[11px] text-emerald-400">Saved!</span>
          )}
        </div>
        <textarea
          id={`fde-notes-${lessonId}`}
          rows={3}
          value={notes}
          onChange={(e) => setDraftNotes(e.target.value)}
          placeholder="Document your customer rollout plan, risks, or stakeholder talking points..."
          className="w-full rounded-lg border border-slate-700 bg-[#090d16] p-3 text-xs text-slate-200 placeholder:text-slate-600 focus:border-cyan-500 focus:outline-none"
        />
        <button
          type="button"
          onClick={handleSaveNotes}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-500/50 hover:text-white"
        >
          <Save className="h-3.5 w-3.5" />
          Save Field Notes
        </button>
      </div>
    </div>
  );
}
