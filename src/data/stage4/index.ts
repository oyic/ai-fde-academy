import type { LessonContent } from "@/types/curriculum";
import { lesson41 } from "./lesson-4-1";
import { lesson42 } from "./lesson-4-2";
import { lesson43 } from "./lesson-4-3";

export const STAGE_4_LESSONS: Record<string, LessonContent> = {
  "4.1": lesson41,
  "4.2": lesson42,
  "4.3": lesson43,
};
