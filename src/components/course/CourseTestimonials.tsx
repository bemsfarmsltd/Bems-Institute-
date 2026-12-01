"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Quote } from "lucide-react";
import { apiFetch } from "@/lib/api-client";

interface GraduateOutcome {
  id: string;
  name: string;
  courseId: string;
  courseSlug?: string;
  courseTitle?: string;
  headline?: string | null;
  company?: string | null;
  quote?: string | null;
  photoUrl?: string | null;
  featured?: boolean;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "B";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function CourseTestimonials({ courseId }: { courseId: string }) {
  const [outcomes, setOutcomes] = useState<GraduateOutcome[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);
  const scrollerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiFetch("/api/graduates");
        if (!res.ok) return;
        const data = (await res.json()) as { outcomes?: GraduateOutcome[] };
        const list = (data.outcomes ?? []).filter(
          (item) => typeof item.quote === "string" && item.quote.trim().length > 0
        );
        // Show this course's stories first, then the rest
        list.sort((a, b) => {
          const aMatch = a.courseId === courseId ? 0 : 1;
          const bMatch = b.courseId === courseId ? 0 : 1;
          return aMatch - bMatch;
        });
        if (active) setOutcomes(list);
      } catch {
        // Stay hidden if the endpoint fails
      } finally {
        if (active) setLoaded(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [courseId]);

  const updateScrollButtons = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 4);
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateScrollButtons();
    window.addEventListener("resize", updateScrollButtons);
    return () => window.removeEventListener("resize", updateScrollButtons);
  }, [outcomes.length, updateScrollButtons]);

  const scrollByCard = (direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const step = Math.max(280, Math.round(el.clientWidth * 0.8));
    el.scrollBy({
      left: direction * step,
      behavior: reducedMotion ? "auto" : "smooth"
    });
  };

  if (!loaded || outcomes.length === 0) {
    return null;
  }

  return (
    <section
      aria-labelledby="course-testimonials-heading"
      className="bg-[#F4F2F8] py-12 md:py-16 border-t border-[#EAE5F3]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-4 mb-8">
          <h2
            id="course-testimonials-heading"
            className="font-display text-2xl sm:text-3xl font-extrabold text-[#303654] tracking-tight"
          >
            What our learners say
          </h2>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => scrollByCard(-1)}
              disabled={!canPrev}
              aria-label="Previous learner stories"
              className="w-10 h-10 rounded-full border border-[#D8CFE8] bg-white text-[#303654] flex items-center justify-center hover:border-[#AE54C6] hover:text-[#AE54C6] disabled:opacity-40 disabled:cursor-not-allowed transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#AE54C6]"
            >
              <ChevronLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => scrollByCard(1)}
              disabled={!canNext}
              aria-label="Next learner stories"
              className="w-10 h-10 rounded-full border border-[#D8CFE8] bg-white text-[#303654] flex items-center justify-center hover:border-[#AE54C6] hover:text-[#AE54C6] disabled:opacity-40 disabled:cursor-not-allowed transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#AE54C6]"
            >
              <ChevronRight className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div
          ref={scrollerRef}
          onScroll={updateScrollButtons}
          className="flex gap-5 overflow-x-auto snap-x snap-mandatory scroll-smooth motion-reduce:scroll-auto pb-2"
        >
          {outcomes.map((item) => {
            const roleLine = [item.headline?.trim(), item.company?.trim()]
              .filter(Boolean)
              .join(" · ");

            return (
              <article
                key={item.id}
                className="snap-start shrink-0 w-[85%] sm:w-[calc(50%-10px)] lg:w-[calc(33.333%-14px)] bg-white rounded-2xl border border-[#EAE5F3] p-6 shadow-sm flex flex-col justify-between gap-5"
              >
                <div>
                  <Quote
                    className="w-7 h-7 text-[#AE54C6] mb-3"
                    aria-hidden="true"
                  />
                  <p className="text-sm sm:text-base text-[#24292D] leading-relaxed">
                    {item.quote}
                  </p>
                </div>

                <div className="flex items-center gap-3 pt-3 border-t border-slate-100">
                  {item.photoUrl ? (
                    // An admin-entered link that may be on any host, so a plain <img>.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.photoUrl}
                      alt={item.name}
                      loading="lazy"
                      className="w-10 h-10 rounded-full object-cover shrink-0 bg-slate-100"
                    />
                  ) : (
                    <div
                      aria-hidden="true"
                      className="w-10 h-10 rounded-full bg-[#F6ECF9] text-[#AE54C6] font-display font-bold text-xs flex items-center justify-center shrink-0"
                    >
                      {getInitials(item.name)}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#303654] truncate">
                      {item.name}
                    </p>
                    {roleLine && (
                      <p className="text-xs text-slate-600 truncate">
                        {roleLine}
                      </p>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
