import type { LessonContent } from "@/types/curriculum";
import { lesson31 } from "./lesson-3-1";
import { lesson32 } from "./lesson-3-2";
import { lesson33 } from "./lesson-3-3";

export const STAGE_3_LESSONS: Record<string, LessonContent> = {
  "3.1": lesson31,
  "3.2": lesson32,
  "3.3": lesson33,
};
