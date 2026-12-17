import type { LessonContent } from "@/types/curriculum";
import { lesson21 } from "./lesson-2-1";
import { lesson22 } from "./lesson-2-2";
import { lesson23 } from "./lesson-2-3";

export const STAGE_2_LESSONS: Record<string, LessonContent> = {
  "2.1": lesson21,
  "2.2": lesson22,
  "2.3": lesson23,
};
