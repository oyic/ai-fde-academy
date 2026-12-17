import { notFound } from "next/navigation";
import { LESSONS, getLessonMeta } from "@/data/curriculum";
import { STAGE_1_LESSONS } from "@/data/stage1";
import { LessonWorkbench } from "@/components/lesson/LessonWorkbench";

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

  const content = STAGE_1_LESSONS[id];
  return <LessonWorkbench meta={meta} content={content} />;
}
