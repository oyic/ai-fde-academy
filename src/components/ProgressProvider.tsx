"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  createDefaultProgress,
  type FdeNoteState,
  type LabState,
  type ProgressData,
  type QuizResult,
  type SavedArtifact,
} from "@/types/progress";

interface ProgressContextValue {
  progress: ProgressData;
  isLoading: boolean;
  isSaving: boolean;
  error: string | null;
  toggleLessonComplete: (lessonId: string, completed: boolean) => Promise<void>;
  saveQuizResult: (lessonId: string, result: QuizResult) => Promise<void>;
  saveLabState: (lessonId: string, state: LabState) => Promise<void>;
  saveFdeNote: (lessonId: string, note: FdeNoteState) => Promise<void>;
  upsertArtifact: (artifact: SavedArtifact) => Promise<void>;
  deleteArtifact: (artifactId: string) => Promise<void>;
  resetProgress: () => Promise<void>;
}

const ProgressContext = createContext<ProgressContextValue | null>(null);

export function ProgressProvider({ children }: { children: React.ReactNode }) {
  const [progress, setProgress] = useState<ProgressData>(createDefaultProgress);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/progress", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error("Failed to load local progress");
        return (await res.json()) as ProgressData;
      })
      .then((data) => {
        if (active) {
          setProgress(data);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Progress load error");
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const patchProgress = useCallback(async (payload: Record<string, unknown>) => {
    setIsSaving(true);
    try {
      const res = await fetch("/api/progress", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Failed to persist progress");
      const updated = (await res.json()) as ProgressData;
      setProgress(updated);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setIsSaving(false);
    }
  }, []);

  const toggleLessonComplete = useCallback(
    async (lessonId: string, completed: boolean) => {
      await patchProgress({ toggleLessonComplete: { lessonId, completed } });
    },
    [patchProgress]
  );

  const saveQuizResult = useCallback(
    async (lessonId: string, result: QuizResult) => {
      await patchProgress({ quizResult: { lessonId, ...result } });
    },
    [patchProgress]
  );

  const saveLabState = useCallback(
    async (lessonId: string, state: LabState) => {
      await patchProgress({ labState: { lessonId, ...state } });
    },
    [patchProgress]
  );

  const saveFdeNote = useCallback(
    async (lessonId: string, note: FdeNoteState) => {
      await patchProgress({ fdeNote: { lessonId, ...note } });
    },
    [patchProgress]
  );

  const upsertArtifact = useCallback(
    async (artifact: SavedArtifact) => {
      await patchProgress({ upsertArtifact: artifact });
    },
    [patchProgress]
  );

  const deleteArtifact = useCallback(
    async (artifactId: string) => {
      await patchProgress({ deleteArtifactId: artifactId });
    },
    [patchProgress]
  );

  const resetProgress = useCallback(async () => {
    setIsSaving(true);
    try {
      const res = await fetch("/api/progress", { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to reset progress");
      const updated = (await res.json()) as ProgressData;
      setProgress(updated);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Reset failed");
    } finally {
      setIsSaving(false);
    }
  }, []);

  return (
    <ProgressContext.Provider
      value={{
        progress,
        isLoading,
        isSaving,
        error,
        toggleLessonComplete,
        saveQuizResult,
        saveLabState,
        saveFdeNote,
        upsertArtifact,
        deleteArtifact,
        resetProgress,
      }}
    >
      {children}
    </ProgressContext.Provider>
  );
}

export function useProgress(): ProgressContextValue {
  const ctx = useContext(ProgressContext);
  if (!ctx) {
    throw new Error("useProgress must be used within a ProgressProvider");
  }
  return ctx;
}
