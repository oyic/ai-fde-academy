import { NextResponse } from "next/server";
import { z } from "zod";
import { createDefaultProgress } from "@/types/progress";
import { readProgress, updateProgress, writeProgressAtomic } from "@/lib/progress-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ArtifactSchema = z.object({
  id: z.string().min(1),
  type: z.enum(["workflow-dossier", "eval-suite", "readout"]),
  lessonId: z.string().min(1),
  title: z.string().min(1),
  summary: z.string(),
  data: z.record(z.string(), z.unknown()),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const PatchSchema = z.object({
  toggleLessonComplete: z
    .object({
      lessonId: z.string().min(1),
      completed: z.boolean(),
    })
    .optional(),
  quizResult: z
    .object({
      lessonId: z.string().min(1),
      answers: z.record(z.string(), z.number()),
      score: z.number().int().min(0),
      total: z.number().int().min(1),
      completedAt: z.string(),
    })
    .optional(),
  labState: z
    .object({
      lessonId: z.string().min(1),
      passed: z.boolean(),
      lastInput: z.unknown().optional(),
      lastOutput: z.unknown().optional(),
      updatedAt: z.string(),
    })
    .optional(),
  fdeNote: z
    .object({
      lessonId: z.string().min(1),
      selectedOptionId: z.string().optional(),
      notes: z.string(),
      resolved: z.boolean(),
      updatedAt: z.string(),
    })
    .optional(),
  upsertArtifact: ArtifactSchema.optional(),
  deleteArtifactId: z.string().optional(),
});

export async function GET() {
  try {
    const progress = await readProgress();
    return NextResponse.json(progress);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to read progress";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const parsed = PatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid progress update payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const patch = parsed.data;
    const updated = await updateProgress((current) => {
      const next = {
        ...current,
        completedLessons: [...current.completedLessons],
        quizResults: { ...current.quizResults },
        labStates: { ...current.labStates },
        fdeNotes: { ...current.fdeNotes },
        savedArtifacts: [...current.savedArtifacts],
      };

      if (patch.toggleLessonComplete) {
        const { lessonId, completed } = patch.toggleLessonComplete;
        const set = new Set(next.completedLessons);
        if (completed) {
          set.add(lessonId);
        } else {
          set.delete(lessonId);
        }
        next.completedLessons = Array.from(set);
      }

      if (patch.quizResult) {
        const { lessonId, ...rest } = patch.quizResult;
        next.quizResults[lessonId] = rest;
      }

      if (patch.labState) {
        const { lessonId, ...rest } = patch.labState;
        next.labStates[lessonId] = rest;
      }

      if (patch.fdeNote) {
        const { lessonId, ...rest } = patch.fdeNote;
        next.fdeNotes[lessonId] = rest;
      }

      if (patch.upsertArtifact) {
        const idx = next.savedArtifacts.findIndex((a) => a.id === patch.upsertArtifact!.id);
        if (idx >= 0) {
          next.savedArtifacts[idx] = patch.upsertArtifact;
        } else {
          next.savedArtifacts.unshift(patch.upsertArtifact);
        }
      }

      if (patch.deleteArtifactId) {
        next.savedArtifacts = next.savedArtifacts.filter(
          (a) => a.id !== patch.deleteArtifactId
        );
      }

      return next;
    });

    return NextResponse.json(updated);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update progress";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    const reset = await writeProgressAtomic(createDefaultProgress());
    return NextResponse.json(reset);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to reset progress";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
