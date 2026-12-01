"use client";


// "What our learners say" on the course page (the owner's reference: a row
// of quote cards with arrows). ANTIGRAVITY builds this; see the brief in
// TASKS.md. Data: GET /api/graduates -> { outcomes: [{ id, name, courseId,
// courseSlug, courseTitle, headline, company, quote, photoUrl, featured }] },
// only stories an admin published with the graduate's consent. Show this
// course's stories first, then others; render nothing when there are none.
export function CourseTestimonials({ courseId }: { courseId: string }) {
  void courseId;
  return null;
}
