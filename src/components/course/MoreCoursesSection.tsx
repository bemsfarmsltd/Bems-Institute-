"use client";

import type { LMSCourse } from "@/types/lms";

// "More courses like this" at the foot of the course page (the owner's
// reference: a row of small course cards). ANTIGRAVITY builds this; see the
// brief in TASKS.md. Data: useLMS().courses minus this one; covers from
// getCourseCover(slug). Render nothing when there are no other courses.
export function MoreCoursesSection({ course }: { course: LMSCourse }) {
  void course;
  return null;
}
