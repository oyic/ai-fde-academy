"use client";

import { useState } from "react";
import { Award, CheckCircle2, RotateCcw, XCircle } from "lucide-react";
import type { QuizQuestion } from "@/types/curriculum";
import { useProgress } from "@/components/ProgressProvider";

export function MasteryQuiz({
  lessonId,
  questions,
}: {
  lessonId: string;
  questions: QuizQuestion[];
}) {
  const { progress, saveQuizResult } = useProgress();
  const saved = progress.quizResults[lessonId];

  const [draftAnswers, setDraftAnswers] = useState<Record<string, number> | null>(null);
  const answers = draftAnswers ?? saved?.answers ?? {};

  const answeredCount = Object.keys(answers).length;
  const correctCount = questions.reduce((acc, q) => {
    return acc + (answers[q.id] === q.correctIndex ? 1 : 0);
  }, 0);

  const handleChoose = async (questionId: string, optionIndex: number) => {
    const nextAnswers = { ...answers, [questionId]: optionIndex };
    setDraftAnswers(nextAnswers);

    const score = questions.reduce(
      (acc, q) => acc + (nextAnswers[q.id] === q.correctIndex ? 1 : 0),
      0
    );

    await saveQuizResult(lessonId, {
      answers: nextAnswers,
      score,
      total: questions.length,
      completedAt: new Date().toISOString(),
    });
    setDraftAnswers(null);
  };

  const handleResetQuiz = async () => {
    setDraftAnswers({});
    await saveQuizResult(lessonId, {
      answers: {},
      score: 0,
      total: questions.length,
      completedAt: new Date().toISOString(),
    });
    setDraftAnswers(null);
  };

  return (
    <div className="space-y-5">
      {/* Score Banner */}
      <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#090d16] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <Award className="h-4 w-4 text-amber-400" />
          <div>
            <div className="text-xs font-semibold text-white">
              Mastery Check ({answeredCount}/{questions.length} answered)
            </div>
            <div className="font-mono text-[11px] text-slate-400">
              Score: {correctCount}/{questions.length}
            </div>
          </div>
        </div>
        {answeredCount > 0 && (
          <button
            type="button"
            onClick={handleResetQuiz}
            className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] text-slate-300 hover:text-white"
          >
            <RotateCcw className="h-3 w-3" />
            Retry
          </button>
        )}
      </div>

      {/* Questions */}
      {questions.map((q, qIdx) => {
        const chosen = answers[q.id];
        const hasAnswered = chosen !== undefined;

        return (
          <div
            key={q.id}
            className="rounded-lg border border-slate-800 bg-[#090d16] p-4 space-y-3"
          >
            <div className="font-mono text-[11px] text-cyan-400">
              QUESTION {qIdx + 1} OF {questions.length}
            </div>
            <p className="text-xs leading-relaxed text-slate-400 bg-[#0d1320] rounded border border-slate-800/80 p-2.5">
              {q.scenario}
            </p>
            <div className="text-xs font-semibold text-white">{q.prompt}</div>

            <div className="space-y-2">
              {q.options.map((opt, optIdx) => {
                const isSelected = chosen === optIdx;
                const isCorrect = optIdx === q.correctIndex;

                let style =
                  "border-slate-800 bg-[#0f1624] text-slate-300 hover:border-slate-600";
                if (hasAnswered) {
                  if (isSelected && isCorrect) {
                    style = "border-emerald-500/60 bg-emerald-950/30 text-emerald-100";
                  } else if (isSelected && !isCorrect) {
                    style = "border-rose-500/60 bg-rose-950/30 text-rose-100";
                  } else if (isCorrect) {
                    style = "border-emerald-500/30 bg-emerald-950/10 text-emerald-200";
                  }
                }

                return (
                  <button
                    key={optIdx}
                    type="button"
                    onClick={() => handleChoose(q.id, optIdx)}
                    className={`w-full text-left rounded-md border p-2.5 text-xs transition-colors ${style}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span>{opt}</span>
                      {hasAnswered && isSelected && (
                        isCorrect ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                        ) : (
                          <XCircle className="h-4 w-4 shrink-0 text-rose-400" />
                        )
                      )}
                    </div>
                    {hasAnswered && isSelected && (
                      <div className="mt-2 border-t border-slate-700/60 pt-2 text-[11px] leading-relaxed text-slate-200">
                        {q.explanations[optIdx]}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
