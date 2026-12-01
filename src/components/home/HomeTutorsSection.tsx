"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { useLMS } from "@/context/LMSContext";
import { ArrowUpRight, BadgeCheck, Star } from "lucide-react";

// "Course Faculty" in the style of the owner's reference (the LMS theme's
// "Featured Instructors"): a dark band with outlined cards, each holding a
// big square photo, a verified tick and a link button, then the tutor's
// name, role and rating. Our palette and fonts. The photo comes from the
// course's tutorPhotoUrl (set in Admin, a real photo of that tutor); until
// one is set the card shows the tutor's initials. The rating only shows
// once students have reviewed that tutor's courses.
type Tutor = {
  name: string;
  role: string;
  photoUrl: string | null;
  courses: { id: string; slug: string; title: string }[];
  ratingSum: number;
  ratingCount: number;
};

function initialsOf(name: string) {
  return name
    .replace(/^(mr|mrs|ms|miss|dr|prof).?s+/i, "")
    .split(/s+/)
    .map((w) => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export function HomeTutorsSection() {
  const { courses } = useLMS();

  const tutors = useMemo(() => {
    const map = new Map<string, Tutor>();
    for (const c of courses) {
      const key = c.tutor.trim();
      if (!key) continue;
      const avg = c.stats?.rating?.average ?? null;
      const count = c.stats?.rating?.count ?? 0;
      let t = map.get(key);
      if (!t) {
        t = { name: key, role: c.tutorRole, photoUrl: null, courses: [], ratingSum: 0, ratingCount: 0 };
        map.set(key, t);
      }
      t.photoUrl = t.photoUrl ?? (c.tutorPhotoUrl || null);
      t.courses.push({ id: c.id, slug: c.slug, title: c.title });
      if (avg !== null && count > 0) {
        t.ratingSum += avg * count;
        t.ratingCount += count;
      }
    }
    return Array.from(map.values());
  }, [courses]);

  if (tutors.length === 0) return null;

  return (
    <section aria-labelledby="faculty-heading" className="py-16 md:py-24 bg-[#303654]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-10 sm:mb-14">
          <span className="inline-block text-sm sm:text-base font-semibold text-white underline underline-offset-4 decoration-[#AE54C6] decoration-2 mb-3">
            Course Faculty
          </span>
          <h2 id="faculty-heading" className="font-display text-2xl sm:text-4xl font-black text-white tracking-tight mb-3">
            Learn from practising tutors
          </h2>
          <p className="text-sm sm:text-base text-white/85">
            Each course is led by an industry practitioner who reviews your projects and hosts live
            support sessions.
          </p>
        </div>

        <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-7">
          {tutors.map((t) => {
            const first = t.courses[0];
            const rating = t.ratingCount > 0 ? (t.ratingSum / t.ratingCount).toFixed(1) : null;
            return (
              <li
                key={t.name}
                className="group rounded-2xl border border-white/15 bg-white/[0.04] p-5 sm:p-6 transition-colors hover:border-[#AE54C6]/70 hover:bg-white/[0.07] motion-reduce:transition-none"
              >
                <div className="relative aspect-[5/4] sm:aspect-square rounded-xl overflow-hidden bg-gradient-to-br from-[#F6EEF9] to-[#E6E8F2]">
                  {t.photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={t.photoUrl}
                      alt={`Photo of ${t.name}`}
                      loading="lazy"
                      className="w-full h-full object-cover object-center"
                    />
                  ) : (
                    <div aria-hidden="true" className="w-full h-full flex items-center justify-center">
                      <span className="font-display text-6xl sm:text-7xl font-black text-[#303654]/85 tracking-tight">
                        {initialsOf(t.name)}
                      </span>
                    </div>
                  )}

                  <span
                    title="BEMS faculty"
                    className="absolute top-3 left-3 w-9 h-9 rounded-full bg-white shadow-sm flex items-center justify-center"
                  >
                    <BadgeCheck aria-hidden="true" className="w-6 h-6 text-white fill-emerald-500" />
                    <span className="sr-only">BEMS faculty</span>
                  </span>

                  {first && (
                    <Link
                      href={`/courses/${first.slug}`}
                      aria-label={`See ${t.name}'s course: ${first.title}`}
                      className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white shadow-sm flex items-center justify-center text-[#303654] hover:bg-[#AE54C6] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#AE54C6] focus-visible:ring-offset-2 transition-colors motion-reduce:transition-none"
                    >
                      <ArrowUpRight aria-hidden="true" className="w-4 h-4" />
                    </Link>
                  )}
                </div>

                <div className="mt-5 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-display text-lg sm:text-xl font-bold text-white leading-snug">{t.name}</h3>
                    <p className="text-sm text-white/75 mt-1 leading-snug">{t.role}</p>
                  </div>
                  {rating && (
                    <p className="shrink-0 flex items-center gap-1.5 text-sm font-semibold text-white pt-1">
                      <Star aria-hidden="true" className="w-4 h-4 text-amber-400 fill-amber-400" />
                      <span className="sr-only">Rated</span>
                      {rating}
                      <span className="sr-only">out of 5 from {t.ratingCount} reviews</span>
                    </p>
                  )}
                </div>

                <p className="mt-3 text-xs text-white/70">
                  Teaches{" "}
                  {t.courses.map((c, i) => (
                    <React.Fragment key={c.id}>
                      {i > 0 && ", "}
                      <Link href={`/courses/${c.slug}`} className="font-bold text-[#E2B6EE] hover:text-white hover:underline">
                        {c.title}
                      </Link>
                    </React.Fragment>
                  ))}
                </p>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
