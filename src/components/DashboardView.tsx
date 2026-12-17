"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  FileCode2,
  Layers,
  RotateCcw,
  Trash2,
} from "lucide-react";
import {
  LESSONS,
  STAGES,
  getLessonsForStage,
  getNextRecommendedLesson,
} from "@/data/curriculum";
import { useProgress } from "./ProgressProvider";

export function DashboardView() {
  const { progress, isLoading, deleteArtifact, resetProgress } = useProgress();
  const [expandedArtifactId, setExpandedArtifactId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const completedSet = new Set(progress.completedLessons);
  const totalLessons = LESSONS.length;
  const completedCount = completedSet.size;
  const overallPct = Math.round((completedCount / totalLessons) * 100);

  const stage1Lessons = getLessonsForStage(1);
  const stage1Done = stage1Lessons.filter((l) => completedSet.has(l.id)).length;

  const quizEntries = Object.values(progress.quizResults);
  const totalQuestions = quizEntries.reduce((sum, q) => sum + q.total, 0);
  const totalCorrect = quizEntries.reduce((sum, q) => sum + q.score, 0);
  const quizAccuracy =
    totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : null;

  const nextLesson = getNextRecommendedLesson(progress.completedLessons);

  return (
    <div className="mx-auto max-w-6xl px-6 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between border-b border-slate-800/90 pb-6">
        <div>
          <div className="font-mono text-xs uppercase tracking-wider text-cyan-400">
            Engineering Workbench
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            AI Engineering &amp; FDE Academy
          </h1>
          <p className="mt-1.5 text-sm text-slate-400 max-w-2xl">
            Master production AI systems, deterministic schemas, and Forward Deployed
            Engineering discovery through interactive architecture diagrams, runnable labs,
            and field scenarios.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-300 hover:border-slate-600 hover:text-white transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Progress
            </button>
          ) : (
            <div className="flex items-center gap-2 rounded-md border border-rose-500/40 bg-rose-950/30 px-3 py-1.5 text-xs">
              <span className="text-rose-200">Clear ./data/progress.json?</span>
              <button
                type="button"
                onClick={async () => {
                  await resetProgress();
                  setConfirmReset(false);
                }}
                className="rounded bg-rose-600 px-2 py-0.5 font-medium text-white hover:bg-rose-500"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="text-slate-400 hover:text-white"
              >
                Cancel
              </button>
            </div>
          )}

          <Link
            href={`/lesson/${nextLesson.id}`}
            className="inline-flex items-center gap-2 rounded-md bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 transition-colors"
          >
            <span>Resume {nextLesson.number}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <section aria-label="Progress Summary" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-[#0f1624] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Overall Completion</span>
            <BookOpen className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-white">
            {isLoading ? "—" : `${overallPct}%`}
          </div>
          <div className="mt-1 font-mono text-xs text-slate-500">
            {completedCount} of {totalLessons} lessons completed
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0f1624] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Stage 1 Active Module</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-white">
            {isLoading ? "—" : `${stage1Done}/${stage1Lessons.length}`}
          </div>
          <div className="mt-1 font-mono text-xs text-slate-500">
            Foundations &amp; Discovery
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0f1624] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Quiz Accuracy</span>
            <Award className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-white">
            {quizAccuracy !== null ? `${quizAccuracy}%` : "—"}
          </div>
          <div className="mt-1 font-mono text-xs text-slate-500">
            {totalQuestions > 0
              ? `${totalCorrect}/${totalQuestions} correct answers`
              : "Complete a Mastery Check"}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0f1624] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Saved FDE Artifacts</span>
            <FileCode2 className="h-4 w-4 text-violet-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-white">
            {progress.savedArtifacts.length}
          </div>
          <div className="mt-1 font-mono text-xs text-slate-500">
            Dossiers, Eval Suites &amp; Readouts
          </div>
        </div>
      </section>

      {/* Stage Breakdown */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-base font-semibold text-white">
            <Layers className="h-4 w-4 text-cyan-400" />
            Stage Breakdown
          </h2>
          <span className="font-mono text-xs text-slate-500">
            5 Stages · 15 Lessons
          </span>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {STAGES.map((stage) => {
            const lessons = getLessonsForStage(stage.id);
            const done = lessons.filter((l) => completedSet.has(l.id)).length;
            const pct = Math.round((done / lessons.length) * 100);
            const isActiveStage = lessons.some((l) => l.isImplemented);

            return (
              <div
                key={stage.id}
                className={`rounded-xl border p-4 flex flex-col justify-between ${
                  isActiveStage
                    ? "border-slate-700 bg-[#0f1624]"
                    : "border-slate-800/70 bg-[#0c121e]"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold text-cyan-400">
                      STAGE {stage.id}
                    </span>
                    <span
                      className={`rounded px-2 py-0.5 font-mono text-[10px] ${
                        isActiveStage
                          ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                          : "bg-slate-800 text-slate-400"
                      }`}
                    >
                      {isActiveStage ? "ACTIVE" : "SYLLABUS"}
                    </span>
                  </div>
                  <h3 className="mt-2 text-sm font-semibold text-white">{stage.title}</h3>
                  <p className="mt-1 text-xs text-slate-400">{stage.subtitle}</p>

                  <div className="mt-4 space-y-1.5">
                    {lessons.map((lesson) => {
                      const lessonDone = completedSet.has(lesson.id);
                      return (
                        <Link
                          key={lesson.id}
                          href={`/lesson/${lesson.id}`}
                          className="flex items-center justify-between rounded-md border border-slate-800/80 bg-[#090d16] px-2.5 py-1.5 text-xs hover:border-cyan-500/40 transition-colors"
                        >
                          <span className="truncate text-slate-300">
                            <span className="font-mono text-slate-500 mr-1.5">
                              {lesson.number}
                            </span>
                            {lesson.title}
                          </span>
                          <span className="ml-2 shrink-0 font-mono text-[10px]">
                            {lessonDone ? (
                              <span className="text-emerald-400">DONE</span>
                            ) : lesson.isImplemented ? (
                              <span className="text-cyan-400">OPEN</span>
                            ) : (
                              <span className="text-slate-600">PREVIEW</span>
                            )}
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-800/80">
                  <div className="flex items-center justify-between font-mono text-[11px] text-slate-400">
                    <span>
                      {done}/{lessons.length} completed
                    </span>
                    <span>{pct}%</span>
                  </div>
                  <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full bg-cyan-400 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Saved FDE Artifacts */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-base font-semibold text-white">
            <FileCode2 className="h-4 w-4 text-violet-400" />
            Saved FDE Artifacts
          </h2>
          <Link
            href="/lesson/1.3"
            className="font-mono text-xs text-cyan-400 hover:text-cyan-300"
          >
            + Build Workflow Dossier (Lesson 1.3)
          </Link>
        </div>

        {progress.savedArtifacts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-800 bg-[#0d1320] p-6 text-center">
            <p className="text-sm text-slate-300">
              No saved FDE artifacts yet.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Complete the <strong className="text-slate-300">Workflow Dossier Builder</strong> in{" "}
              <Link href="/lesson/1.3" className="text-cyan-400 underline">
                Lesson 1.3
              </Link>{" "}
              to persist your first customer discovery dossier locally.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {progress.savedArtifacts.map((artifact) => {
              const isExpanded = expandedArtifactId === artifact.id;
              return (
                <div
                  key={artifact.id}
                  className="rounded-xl border border-slate-800 bg-[#0f1624] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-violet-500/15 border border-violet-500/30 px-2 py-0.5 font-mono text-[10px] uppercase text-violet-300">
                          {artifact.type}
                        </span>
                        <span className="font-mono text-xs text-slate-500">
                          Lesson {artifact.lessonId}
                        </span>
                      </div>
                      <h3 className="mt-1 text-sm font-semibold text-white">
                        {artifact.title}
                      </h3>
                      <p className="text-xs text-slate-400">{artifact.summary}</p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedArtifactId(isExpanded ? null : artifact.id)
                        }
                        className="rounded border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-slate-200 hover:border-cyan-500/50"
                      >
                        {isExpanded ? "Hide JSON" : "Inspect"}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteArtifact(artifact.id)}
                        aria-label={`Delete ${artifact.title}`}
                        className="rounded border border-slate-800 p-1.5 text-slate-500 hover:border-rose-500/40 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <pre className="mt-3 max-h-64 overflow-auto rounded-lg border border-slate-800 bg-[#090d16] p-3 font-mono text-xs text-cyan-200">
                      {JSON.stringify(artifact.data, null, 2)}
                    </pre>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
