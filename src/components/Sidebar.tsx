"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  LayoutDashboard,
  Lock,
  Terminal,
} from "lucide-react";
import { useState } from "react";
import { LESSONS, STAGES, getLessonsForStage } from "@/data/curriculum";
import { useProgress } from "./ProgressProvider";

interface SidebarProps {
  onNavigate?: () => void;
}

export function Sidebar({ onNavigate }: SidebarProps) {
  const pathname = usePathname();
  const { progress, isSaving } = useProgress();
  const [expandedStages, setExpandedStages] = useState<Record<number, boolean>>({
    1: true,
    2: true,
    3: false,
    4: false,
    5: false,
  });

  const completedSet = new Set(progress.completedLessons);
  const totalLessons = LESSONS.length;
  const completedCount = completedSet.size;
  const completionPct = Math.round((completedCount / totalLessons) * 100);

  const toggleStage = (stageId: number) => {
    setExpandedStages((prev) => ({ ...prev, [stageId]: !prev[stageId] }));
  };

  return (
    <aside className="flex h-full w-76 shrink-0 flex-col border-r border-slate-800/90 bg-[#0b101b]">
      {/* Brand Header */}
      <div className="border-b border-slate-800/90 px-4 py-4">
        <Link
          href="/"
          onClick={onNavigate}
          className="group flex items-center gap-2.5 text-slate-100"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-md border border-cyan-500/40 bg-cyan-500/10 text-cyan-400">
            <Terminal className="h-4 w-4" />
          </div>
          <div>
            <div className="text-sm font-semibold tracking-tight group-hover:text-cyan-300 transition-colors">
              AI &amp; FDE Academy
            </div>
            <div className="font-mono text-[11px] text-slate-400">
              LOCAL WORKBENCH v1.0
            </div>
          </div>
        </Link>

        {/* Overall Progress Bar */}
        <div className="mt-4 rounded-lg border border-slate-800 bg-[#0f1624] p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-300">Curriculum Progress</span>
            <span className="font-mono text-cyan-400">
              {completedCount}/{totalLessons} ({completionPct}%)
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-cyan-400 transition-all duration-300"
              style={{ width: `${completionPct}%` }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between font-mono text-[10px] text-slate-500">
            <span>./data/progress.json</span>
            <span>{isSaving ? "saving..." : "synced"}</span>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-2" aria-label="Curriculum">
        <Link
          href="/"
          onClick={onNavigate}
          className={`flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
            pathname === "/"
              ? "bg-cyan-500/10 text-cyan-300 border border-cyan-500/30"
              : "text-slate-300 hover:bg-slate-800/60 hover:text-white border border-transparent"
          }`}
        >
          <LayoutDashboard className="h-4 w-4 shrink-0" />
          <span>Dashboard</span>
        </Link>

        <div className="pt-1 space-y-1.5">
          {STAGES.map((stage) => {
            const stageLessons = getLessonsForStage(stage.id);
            const stageDone = stageLessons.filter((l) => completedSet.has(l.id)).length;
            const isOpen = expandedStages[stage.id] ?? stage.id === 1;

            return (
              <div
                key={stage.id}
                className="rounded-lg border border-slate-800/70 bg-[#0d1320]"
              >
                <button
                  type="button"
                  onClick={() => toggleStage(stage.id)}
                  className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left hover:bg-slate-800/40 rounded-lg transition-colors"
                  aria-expanded={isOpen}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-cyan-400">
                        Stage {stage.id}
                      </span>
                      <span className="font-mono text-[10px] text-slate-500">
                        {stageDone}/{stageLessons.length}
                      </span>
                    </div>
                    <div className="truncate text-xs font-medium text-slate-200">
                      {stage.title}
                    </div>
                  </div>
                  {isOpen ? (
                    <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                  )}
                </button>

                {isOpen && (
                  <div className="border-t border-slate-800/70 px-1.5 py-1.5 space-y-1">
                    {stageLessons.map((lesson) => {
                      const isDone = completedSet.has(lesson.id);
                      const isActive = pathname === `/lesson/${lesson.id}`;

                      return (
                        <Link
                          key={lesson.id}
                          href={`/lesson/${lesson.id}`}
                          onClick={onNavigate}
                          className={`group flex items-start gap-2 rounded-md px-2.5 py-2 text-xs transition-colors ${
                            isActive
                              ? "bg-cyan-500/15 text-cyan-200 border border-cyan-500/35"
                              : "text-slate-300 hover:bg-slate-800/60 hover:text-white border border-transparent"
                          }`}
                        >
                          <div className="mt-0.5 shrink-0">
                            {isDone ? (
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                            ) : lesson.isImplemented ? (
                              <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full border border-slate-600 font-mono text-[9px] text-slate-400 group-hover:border-cyan-400">
                                {lesson.number.split(".")[1]}
                              </span>
                            ) : (
                              <Lock className="h-3.5 w-3.5 text-slate-600" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-mono text-[10px] text-slate-400">
                                {lesson.number}
                              </span>
                              <span className="flex items-center gap-1 font-mono text-[10px] text-slate-500">
                                <Clock className="h-2.5 w-2.5" />
                                {lesson.estimatedMinutes}m
                              </span>
                            </div>
                            <div className="mt-0.5 leading-snug font-medium line-clamp-2">
                              {lesson.title}
                            </div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </nav>
    </aside>
  );
}
