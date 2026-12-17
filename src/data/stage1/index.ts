import type { LessonContent } from "@/types/curriculum";
import { lesson11 } from "./lesson-1-1";
import { lesson12 } from "./lesson-1-2";
import { lesson13 } from "./lesson-1-3";

export const STAGE_1_LESSONS: Record<string, LessonContent> = {
  "1.1": lesson11,
  "1.2": lesson12,
  "1.3": lesson13,
};
