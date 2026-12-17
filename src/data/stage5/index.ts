import type { LessonContent } from "@/types/curriculum";
import { lesson51 } from "./lesson-5-1";
import { lesson52 } from "./lesson-5-2";
import { lesson53 } from "./lesson-5-3";

export const STAGE_5_LESSONS: Record<string, LessonContent> = {
  "5.1": lesson51,
  "5.2": lesson52,
  "5.3": lesson53,
};
