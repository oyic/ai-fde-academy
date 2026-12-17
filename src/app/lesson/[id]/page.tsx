import { notFound } from "next/navigation";
import { LESSONS, getLessonMeta } from "@/data/curriculum";
import { STAGE_1_LESSONS } from "@/data/stage1";
import { STAGE_2_LESSONS } from "@/data/stage2";
import { STAGE_3_LESSONS } from "@/data/stage3";
import { STAGE_4_LESSONS } from "@/data/stage4";
import { STAGE_5_LESSONS } from "@/data/stage5";
import { LessonWorkbench } from "@/components/lesson/LessonWorkbench";

const ALL_IMPLEMENTED_LESSONS = {
  ...STAGE_1_LESSONS,
  ...STAGE_2_LESSONS,
  ...STAGE_3_LESSONS,
  ...STAGE_4_LESSONS,
  ...STAGE_5_LESSONS,
};

export function generateStaticParams() {
  return LESSONS.map((lesson) => ({ id: lesson.id }));
}

export default async function LessonPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const meta = getLessonMeta(id);
  if (!meta) {
    notFound();
  }

  const content = ALL_IMPLEMENTED_LESSONS[id];
  return <LessonWorkbench meta={meta} content={content} />;
}
