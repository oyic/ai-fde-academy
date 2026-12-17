import fs from "node:fs/promises";
import path from "node:path";
import { createDefaultProgress, type ProgressData } from "@/types/progress";

const DATA_DIR = path.join(process.cwd(), "data");
const PROGRESS_FILE = path.join(DATA_DIR, "progress.json");

let writeQueue: Promise<unknown> = Promise.resolve();

async function ensureProgressFile(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    await fs.access(PROGRESS_FILE);
  } catch {
    const initial = createDefaultProgress();
    await fs.writeFile(PROGRESS_FILE, JSON.stringify(initial, null, 2), "utf-8");
  }
}

function normalizeProgress(raw: Partial<ProgressData> | null | undefined): ProgressData {
  const base = createDefaultProgress();
  if (!raw || typeof raw !== "object") {
    return base;
  }

  return {
    completedLessons: Array.isArray(raw.completedLessons)
      ? Array.from(new Set(raw.completedLessons.filter((id): id is string => typeof id === "string")))
      : [],
    quizResults: raw.quizResults && typeof raw.quizResults === "object" ? raw.quizResults : {},
    labStates: raw.labStates && typeof raw.labStates === "object" ? raw.labStates : {},
    fdeNotes: raw.fdeNotes && typeof raw.fdeNotes === "object" ? raw.fdeNotes : {},
    savedArtifacts: Array.isArray(raw.savedArtifacts) ? raw.savedArtifacts : [],
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : base.updatedAt,
  };
}

export async function readProgress(): Promise<ProgressData> {
  await ensureProgressFile();
  try {
    const rawText = await fs.readFile(PROGRESS_FILE, "utf-8");
    const parsed = JSON.parse(rawText) as Partial<ProgressData>;
    return normalizeProgress(parsed);
  } catch {
    const fallback = createDefaultProgress();
    await fs.writeFile(PROGRESS_FILE, JSON.stringify(fallback, null, 2), "utf-8");
    return fallback;
  }
}

export async function writeProgressAtomic(nextData: ProgressData): Promise<ProgressData> {
  const run = writeQueue.then(async () => {
    await ensureProgressFile();
    const stamped: ProgressData = {
      ...normalizeProgress(nextData),
      updatedAt: new Date().toISOString(),
    };
    const tempFile = `${PROGRESS_FILE}.${process.pid}.${Date.now()}.tmp`;
    await fs.writeFile(tempFile, JSON.stringify(stamped, null, 2), "utf-8");
    await fs.rename(tempFile, PROGRESS_FILE);
    return stamped;
  });

  writeQueue = run.catch(() => undefined);
  return run;
}

export async function updateProgress(
  updater: (current: ProgressData) => ProgressData
): Promise<ProgressData> {
  const run = writeQueue.then(async () => {
    const current = await readProgress();
    const updated = updater(current);
    const stamped: ProgressData = {
      ...normalizeProgress(updated),
      updatedAt: new Date().toISOString(),
    };
    const tempFile = `${PROGRESS_FILE}.${process.pid}.${Date.now()}.tmp`;
    await fs.writeFile(tempFile, JSON.stringify(stamped, null, 2), "utf-8");
    await fs.rename(tempFile, PROGRESS_FILE);
    return stamped;
  });

  writeQueue = run.catch(() => undefined);
  return run;
}
