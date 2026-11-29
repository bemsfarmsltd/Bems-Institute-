"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { useLMS } from "@/context/LMSContext";
import { ArrowRight } from "lucide-react";

export function HomeTutorsSection() {
  const { courses } = useLMS();

  const tutors = useMemo(() => {
    const map = new Map<
      string,
      { name: string; role: string; courses: { id: string; slug: string; title: string }[] }
    >();
    for (const c of courses) {
      const key = c.tutor.trim();
      if (!key) continue;
      const existing = map.get(key);
      if (existing) {
        existing.courses.push({ id: c.id, slug: c.slug, title: c.title });
      } else {
        map.set(key, {
          name: key,
          role: c.tutorRole,
          courses: [{ id: c.id, slug: c.slug, title: c.title }]
        });
      }
    }
    return Array.from(map.values());
  }, [courses]);

  if (tutors.length === 0) return null;

  return (
    <section className="py-14 md:py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-10 sm:mb-12">
          <span className="text-xs font-extrabold uppercase tracking-wider text-[#AE54C6] block mb-1.5">
            Course Faculty
          </span>
          <h2 className="text-2xl sm:text-4xl font-extrabold text-[#24292D] tracking-tight mb-2">
            Learn from practising tutors
          </h2>
          <p className="text-sm sm:text-base text-[#645F80]">
            Each course is led by an industry practitioner who reviews your projects and hosts live
            support sessions.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {tutors.map((t) => {
            const initials = t.name
              .split(/\s+/)
              .map((w) => w[0])
              .filter(Boolean)
              .slice(0, 2)
              .join("")
              .toUpperCase();
            return (
              <div
                key={t.name}
                className="m-lift bg-[#FAF8FF] rounded-2xl border border-[#F1E2F5] p-6 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="w-14 h-14 rounded-2xl bg-[#303654] text-white font-black text-lg flex items-center justify-center">
                    {initials}
                  </div>
                  <div>
                    <h3 className="text-base font-black text-[#303654]">{t.name}</h3>
                    <p className="text-xs text-[#645F80] mt-0.5">{t.role}</p>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#E5C8ED]/60 space-y-1.5">
                  {t.courses.map((c) => (
                    <Link
                      key={c.id}
                      href={`/courses/${c.slug}`}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#AE54C6] hover:underline"
                    >
                      <span>{c.title}</span>
                      <ArrowRight className="w-3 h-3" />
                    </Link>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
