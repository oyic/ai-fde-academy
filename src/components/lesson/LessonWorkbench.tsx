"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Circle,
  Clock,
  FlaskConical,
  HelpCircle,
  Lock,
  ShieldAlert,
} from "lucide-react";
import type { LessonContent, LessonMeta } from "@/types/curriculum";
import { LESSONS, STAGES } from "@/data/curriculum";
import { useProgress } from "@/components/ProgressProvider";
import { CodeBlock } from "./CodeBlock";
import { InteractiveDiagram } from "./InteractiveDiagram";
import { FdeScenarioPanel } from "./FdeScenarioPanel";
import { MasteryQuiz } from "./MasteryQuiz";
import { Lab11TokenSampling } from "./labs/Lab11TokenSampling";
import { Lab12StructuredOutputs } from "./labs/Lab12StructuredOutputs";
import { Lab13WorkflowDossier } from "./labs/Lab13WorkflowDossier";
import { Lab21ChunkingHybrid } from "./labs/Lab21ChunkingHybrid";
import { Lab22PermissionRag } from "./labs/Lab22PermissionRag";
import { Lab23SqlGrounding } from "./labs/Lab23SqlGrounding";
import { Lab31ToolLoop } from "./labs/Lab31ToolLoop";
import { Lab32HitlApproval } from "./labs/Lab32HitlApproval";
import { Lab33WebhooksAuth } from "./labs/Lab33WebhooksAuth";
import { Lab41EvalSuite } from "./labs/Lab41EvalSuite";
import { Lab42Guardrails } from "./labs/Lab42Guardrails";
import { Lab43TraceWaterfall } from "./labs/Lab43TraceWaterfall";
import { Lab51ModelTiering } from "./labs/Lab51ModelTiering";
import { Lab52PilotReadout } from "./labs/Lab52PilotReadout";
import { Lab53CoreProductLoop } from "./labs/Lab53CoreProductLoop";

type WorkbenchTab = "lab" | "fde" | "quiz";

function renderLab(lessonId: string) {
  switch (lessonId) {
    case "1.1":
      return <Lab11TokenSampling lessonId={lessonId} />;
    case "1.2":
      return <Lab12StructuredOutputs lessonId={lessonId} />;
    case "1.3":
      return <Lab13WorkflowDossier lessonId={lessonId} />;
    case "2.1":
      return <Lab21ChunkingHybrid lessonId={lessonId} />;
    case "2.2":
      return <Lab22PermissionRag lessonId={lessonId} />;
    case "2.3":
      return <Lab23SqlGrounding lessonId={lessonId} />;
    case "3.1":
      return <Lab31ToolLoop lessonId={lessonId} />;
    case "3.2":
      return <Lab32HitlApproval lessonId={lessonId} />;
    case "3.3":
      return <Lab33WebhooksAuth lessonId={lessonId} />;
    case "4.1":
      return <Lab41EvalSuite lessonId={lessonId} />;
    case "4.2":
      return <Lab42Guardrails lessonId={lessonId} />;
    case "4.3":
      return <Lab43TraceWaterfall lessonId={lessonId} />;
    case "5.1":
      return <Lab51ModelTiering lessonId={lessonId} />;
    case "5.2":
      return <Lab52PilotReadout lessonId={lessonId} />;
    case "5.3":
      return <Lab53CoreProductLoop lessonId={lessonId} />;
    default:
      return null;
  }
}

export function LessonWorkbench({
  meta,
  content,
}: {
  meta: LessonMeta;
  content?: LessonContent;
}) {
  const { progress, toggleLessonComplete } = useProgress();
  const [activeTab, setActiveTab] = useState<WorkbenchTab>("lab");

  const isCompleted = progress.completedLessons.includes(meta.id);
  const stage = STAGES.find((s) => s.id === meta.stageId);

  const currentIdx = LESSONS.findIndex((l) => l.id === meta.id);
  const prevLesson = currentIdx > 0 ? LESSONS[currentIdx - 1] : null;
  const nextLesson =
    currentIdx >= 0 && currentIdx < LESSONS.length - 1 ? LESSONS[currentIdx + 1] : null;

  // Syllabus Preview for Stages 2-5
  if (!content || !meta.isImplemented) {
    return (
      <div className="mx-auto max-w-4xl px-6 py-10 space-y-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-cyan-300"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Dashboard
        </Link>

        <div className="rounded-xl border border-slate-800 bg-[#0f1624] p-8 space-y-4">
          <div className="flex items-center gap-2 font-mono text-xs text-slate-400">
            <Lock className="h-4 w-4 text-slate-500" />
            <span>
              STAGE {meta.stageId}: {stage?.title.toUpperCase()}
            </span>
          </div>
          <h1 className="text-2xl font-bold text-white">
            {meta.number} {meta.title}
          </h1>
          <p className="text-sm text-slate-400">
            Stage 1 (Lessons 1.1, 1.2, and 1.3) is active in this build. This syllabus
            preview shows the planned hands-on lab and FDE scenario for Lesson {meta.number}:
          </p>

          <div className="grid gap-4 sm:grid-cols-2 pt-2">
            <div className="rounded-lg border border-slate-800 bg-[#090d16] p-4">
              <div className="font-mono text-[11px] uppercase text-cyan-400">
                Planned Interactive Lab
              </div>
              <p className="mt-1.5 text-xs text-slate-300">{meta.labSummary}</p>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#090d16] p-4">
              <div className="font-mono text-[11px] uppercase text-amber-400">
                Planned FDE Scenario
              </div>
              <p className="mt-1.5 text-xs text-slate-300">{meta.fdeSummary}</p>
            </div>
          </div>

          <div className="pt-4">
            <Link
              href="/lesson/1.1"
              className="inline-flex items-center gap-2 rounded-md bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
            >
              Go to Stage 1 (Lesson 1.1)
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1600px] px-4 py-6 lg:px-6">
      {/* Top Lesson Header */}
      <div className="mb-6 flex flex-col gap-4 border-b border-slate-800/90 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 font-mono text-xs text-cyan-400">
            <span>STAGE {meta.stageId}</span>
            <span className="text-slate-600">/</span>
            <span>LESSON {meta.number}</span>
            <span className="text-slate-600">·</span>
            <span className="inline-flex items-center gap-1 text-slate-400">
              <Clock className="h-3 w-3" />
              {meta.estimatedMinutes} min
            </span>
          </div>
          <h1 className="mt-1 text-xl font-bold tracking-tight text-white sm:text-2xl">
            {meta.title}
          </h1>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => toggleLessonComplete(meta.id, !isCompleted)}
            className={`inline-flex items-center gap-2 rounded-md border px-3.5 py-2 text-xs font-semibold transition-colors ${
              isCompleted
                ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/20"
                : "border-slate-700 bg-slate-900 text-slate-200 hover:border-cyan-500/50 hover:text-white"
            }`}
          >
            {isCompleted ? (
              <>
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                <span>Completed</span>
              </>
            ) : (
              <>
                <Circle className="h-4 w-4 text-slate-400" />
                <span>Mark Complete</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Desktop Split View: Left (Lesson + Diagram) | Right (Interactive Workbench) */}
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Left Column: Deep Technical Explanation + Diagram + Code */}
        <div className="lg:col-span-7 space-y-6 min-w-0">
          {/* Interactive SVG Architecture Diagram */}
          <InteractiveDiagram spec={content.diagram} />

          {/* Deep Technical Explanation */}
          <div className="space-y-5">
            {content.sections.map((section) => (
              <section
                key={section.id}
                className="rounded-xl border border-slate-800 bg-[#0f1624] p-5 space-y-3"
              >
                <h2 className="text-base font-semibold text-white">
                  {section.heading}
                </h2>
                <p className="text-xs font-medium text-cyan-300/90">
                  {section.summary}
                </p>
                <div className="space-y-2.5 text-sm leading-relaxed text-slate-300">
                  {section.paragraphs.map((p, idx) => (
                    <p key={idx}>{p}</p>
                  ))}
                </div>

                {section.tradeoffs && (
                  <div className="mt-3 overflow-x-auto rounded-lg border border-slate-800 bg-[#090d16]">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-800 bg-[#0d1320] font-mono text-[11px] text-slate-400">
                        <tr>
                          <th className="px-3 py-2">Approach</th>
                          <th className="px-3 py-2">Pros</th>
                          <th className="px-3 py-2">Cons</th>
                          <th className="px-3 py-2">When to Use</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/80 text-slate-300">
                        {section.tradeoffs.map((row, idx) => (
                          <tr key={idx}>
                            <td className="px-3 py-2 font-medium text-white">
                              {row.option}
                            </td>
                            <td className="px-3 py-2 text-emerald-300/90">{row.pros}</td>
                            <td className="px-3 py-2 text-rose-300/90">{row.cons}</td>
                            <td className="px-3 py-2 text-slate-300">{row.whenToUse}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {section.failureModes && (
                  <div className="rounded-lg border border-rose-500/25 bg-rose-950/15 p-3">
                    <div className="font-mono text-[11px] font-semibold uppercase text-rose-300">
                      Production Failure Modes
                    </div>
                    <ul className="mt-1.5 space-y-1 text-xs text-slate-300 list-disc pl-4">
                      {section.failureModes.map((fm, idx) => (
                        <li key={idx}>{fm}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            ))}
          </div>

          {/* Production Code Snippets */}
          <div className="space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider font-mono text-slate-400">
              Production Code Patterns
            </h2>
            {content.codeSnippets.map((snippet) => (
              <CodeBlock key={snippet.id} snippet={snippet} />
            ))}
          </div>

          {/* Lesson Footer Nav */}
          <div className="flex items-center justify-between border-t border-slate-800 pt-5">
            {prevLesson ? (
              <Link
                href={`/lesson/${prevLesson.id}`}
                className="inline-flex items-center gap-2 rounded-md border border-slate-800 bg-[#0f1624] px-3 py-2 text-xs text-slate-300 hover:border-slate-600 hover:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>
                  {prevLesson.number} {prevLesson.title}
                </span>
              </Link>
            ) : (
              <div />
            )}

            {nextLesson && (
              <Link
                href={`/lesson/${nextLesson.id}`}
                className="inline-flex items-center gap-2 rounded-md border border-slate-800 bg-[#0f1624] px-3 py-2 text-xs text-slate-300 hover:border-cyan-500/40 hover:text-white"
              >
                <span>
                  Next: {nextLesson.number} {nextLesson.title}
                </span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
        </div>

        {/* Right Column: Sticky Interactive Workbench */}
        <div className="lg:col-span-5 lg:sticky lg:top-6 min-w-0">
          <div className="rounded-xl border border-slate-800 bg-[#0f1624] overflow-hidden">
            {/* Accessible Tablist */}
            <div
              role="tablist"
              aria-label="Lesson interactive workbench"
              className="flex border-b border-slate-800 bg-[#0b101b] overflow-x-auto"
            >
              <button
                type="button"
                role="tab"
                id="tab-lab"
                aria-selected={activeTab === "lab"}
                onClick={() => setActiveTab("lab")}
                className={`workbench-tab flex flex-1 items-center justify-center gap-1.5 px-3 py-3 text-xs font-medium whitespace-nowrap transition-colors ${
                  activeTab === "lab"
                    ? "text-cyan-300 bg-[#0f1624]"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <FlaskConical className="h-3.5 w-3.5" />
                <span>Hands-On Lab</span>
              </button>

              <button
                type="button"
                role="tab"
                id="tab-fde"
                aria-selected={activeTab === "fde"}
                onClick={() => setActiveTab("fde")}
                className={`workbench-tab flex flex-1 items-center justify-center gap-1.5 px-3 py-3 text-xs font-medium whitespace-nowrap transition-colors ${
                  activeTab === "fde"
                    ? "text-cyan-300 bg-[#0f1624]"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                <span>FDE Scenario</span>
              </button>

              <button
                type="button"
                role="tab"
                id="tab-quiz"
                aria-selected={activeTab === "quiz"}
                onClick={() => setActiveTab("quiz")}
                className={`workbench-tab flex flex-1 items-center justify-center gap-1.5 px-3 py-3 text-xs font-medium whitespace-nowrap transition-colors ${
                  activeTab === "quiz"
                    ? "text-cyan-300 bg-[#0f1624]"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <HelpCircle className="h-3.5 w-3.5" />
                <span>Mastery (3)</span>
              </button>
            </div>

            {/* Tab Panels */}
            <div className="p-4 max-h-[calc(100vh-11rem)] overflow-y-auto">
              <div
                role="tabpanel"
                aria-labelledby="tab-lab"
                hidden={activeTab !== "lab"}
              >
                {renderLab(meta.id)}
              </div>

              <div
                role="tabpanel"
                aria-labelledby="tab-fde"
                hidden={activeTab !== "fde"}
              >
                <FdeScenarioPanel
                  lessonId={meta.id}
                  scenario={content.fdeScenario}
                />
              </div>

              <div
                role="tabpanel"
                aria-labelledby="tab-quiz"
                hidden={activeTab !== "quiz"}
              >
                <MasteryQuiz lessonId={meta.id} questions={content.quiz} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
