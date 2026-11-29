"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { useLMS } from "@/context/LMSContext";
import { CourseCard } from "@/components/CourseCard";

const GALLERY_PHOTOS = [
  {
    src: "/images/track-web-dev.webp",
    alt: "Developers reviewing code together at a laptop workstation"
  },
  {
    src: "/images/track-product-design.webp",
    alt: "Product designer working on an interface prototype at a bright desk"
  },
  {
    src: "/images/track-ai-automation.webp",
    alt: "Engineers collaborating on software workflows in a bright workspace"
  },
  {
    src: "/images/tutor-mentoring.webp",
    alt: "Mentor guiding a learner through code at a desk"
  }
];

export function HomeGalleryCoursesSection() {
  const { courses } = useLMS();

  return (
    <section id="courses" className="py-14 md:py-20 bg-[#FAF8FF] border-y border-[#F1E2F5]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Gallery Strip */}
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#AE54C6] block mb-1">
                Hands-on learning
              </span>
              <h2 className="text-2xl sm:text-4xl font-extrabold text-[#24292D] tracking-tight">
                Inside our courses
              </h2>
            </div>
            <Link
              href="/courses"
              className="m-press inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#AE54C6] hover:underline"
            >
              <span>Browse all courses</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {GALLERY_PHOTOS.map((photo) => (
              <div
                key={photo.src}
                className="relative aspect-[4/3] rounded-2xl overflow-hidden border border-[#F1E2F5] bg-slate-100"
              >
                <Image
                  src={photo.src}
                  alt={photo.alt}
                  fill
                  loading="lazy"
                  sizes="(min-width: 1024px) 25vw, 50vw"
                  className="object-cover object-center"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Courses Grid */}
        {courses.length === 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="bg-white rounded-2xl border border-slate-100 overflow-hidden animate-pulse"
              >
                <div className="aspect-video bg-slate-100" />
                <div className="p-5 space-y-3">
                  <div className="h-4 w-3/4 bg-slate-100 rounded" />
                  <div className="h-3 w-full bg-slate-100 rounded" />
                  <div className="h-3 w-1/2 bg-slate-100 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {courses.map((course) => (
              <CourseCard key={course.id} course={course} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
