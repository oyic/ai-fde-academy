export type ArtifactType = "workflow-dossier" | "eval-suite" | "readout";

export interface SavedArtifact {
  id: string;
  type: ArtifactType;
  lessonId: string;
  title: string;
  summary: string;
  data: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface QuizResult {
  answers: Record<string, number>;
  score: number;
  total: number;
  completedAt: string;
}

export interface LabState {
  passed: boolean;
  lastInput?: unknown;
  lastOutput?: unknown;
  updatedAt: string;
}

export interface FdeNoteState {
  selectedOptionId?: string;
  notes: string;
  resolved: boolean;
  updatedAt: string;
}

export interface ProgressData {
  completedLessons: string[];
  quizResults: Record<string, QuizResult>;
  labStates: Record<string, LabState>;
  fdeNotes: Record<string, FdeNoteState>;
  savedArtifacts: SavedArtifact[];
  updatedAt: string;
}

export function createDefaultProgress(): ProgressData {
  return {
    completedLessons: [],
    quizResults: {},
    labStates: {},
    fdeNotes: {},
    savedArtifacts: [],
    updatedAt: new Date().toISOString(),
  };
}
