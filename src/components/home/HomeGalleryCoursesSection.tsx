"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { useLMS } from "@/context/LMSContext";

interface GalleryTileSpec {
  id: string;
  slug: string;
  src: string;
  alt: string;
}

const GALLERY_TILES: GalleryTileSpec[] = [
  // Row 1: one photo per course
  {
    id: "web-dev-1",
    slug: "web-dev",
    src: "/images/gallery/web-dev-1.webp",
    alt: "Laptop on a warm wooden desk showing a split code editor and website layout preview"
  },
  {
    id: "ai-automation-1",
    slug: "ai-automation",
    src: "/images/gallery/ai-automation-1.webp",
    alt: "Widescreen monitor displaying a purple and navy node-based automation workflow diagram"
  },
  {
    id: "product-design-1",
    slug: "product-design",
    src: "/images/gallery/product-design-1.webp",
    alt: "Open sketchbook with hand-drawn mobile wireframes beside pastel purple and yellow sticky notes"
  },
  {
    id: "cybersecurity-1",
    slug: "cybersecurity",
    src: "/images/gallery/cybersecurity-1.webp",
    alt: "Laptop and monitor displaying a security dashboard with a glowing purple shield and padlock motif"
  },
  // Row 2: second photo per course
  {
    id: "web-dev-2",
    slug: "web-dev",
    src: "/images/gallery/web-dev-2.webp",
    alt: "Laptop, tablet, and smartphone arranged side by side displaying a responsive website layout"
  },
  {
    id: "ai-automation-2",
    slug: "ai-automation",
    src: "/images/gallery/ai-automation-2.webp",
    alt: "Over-the-shoulder view of someone working at a bright desk beside an AI chatbot-style interface"
  },
  {
    id: "product-design-2",
    slug: "product-design",
    src: "/images/gallery/product-design-2.webp",
    alt: "Desktop display showing three mobile app mockups and a circular colour palette swatch panel"
  },
  {
    id: "cybersecurity-2",
    slug: "cybersecurity",
    src: "/images/gallery/cybersecurity-2.webp",
    alt: "Person inspecting abstract network activity graphs and coloured log strips across two monitors"
  }
];

export function HomeGalleryCoursesSection() {
  const { courses } = useLMS();

  const visibleTiles = GALLERY_TILES.flatMap((tile) => {
    const course = courses.find((c) => c.slug === tile.slug);
    return course ? [{ tile, course }] : [];
  });

  return (
    <section id="courses" className="pt-14 md:pt-20 bg-white">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 text-center mb-10 md:mb-12">
        <h2 className="font-display text-2xl sm:text-4xl font-black text-[#303654] tracking-tight">
          Inside our courses
        </h2>
        <div
          className="w-16 h-1 rounded-full bg-[#AE54C6] mx-auto my-4"
          aria-hidden="true"
        />
        <Link
          href="/courses"
          className="inline-flex items-center gap-1.5 text-sm font-bold text-[#AE54C6] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#AE54C6] rounded px-2 py-1"
        >
          <span>Browse all courses</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </Link>
      </div>

      {courses.length === 0 ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-0 w-full">
          {GALLERY_TILES.map((tile) => (
            <div
              key={tile.id}
              className="aspect-[4/3] bg-slate-100 animate-pulse motion-reduce:animate-none"
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-0 w-full">
          {visibleTiles.map(({ tile, course }) => {
            const subline = course.badge?.trim()
              ? course.badge
              : `${course.level ?? "Beginner"} · Self-paced`;

            return (
              <Link
                key={tile.id}
                href={`/courses/${course.slug}`}
                aria-label={`${course.title} course`}
                className="group relative block aspect-[4/3] overflow-hidden bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#303654] focus-visible:ring-inset"
              >
                <Image
                  src={tile.src}
                  alt={tile.alt}
                  fill
                  loading="lazy"
                  sizes="(min-width: 1024px) 25vw, 50vw"
                  className="object-cover object-center transition-transform duration-300 group-hover:scale-105 group-focus-visible:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100 motion-reduce:group-focus-visible:scale-100"
                />

                {/* Always-visible slim label on phones and tablets (no hover) */}
                <div className="lg:hidden absolute inset-x-0 bottom-0 bg-[#AE54C6]/95 px-3 py-1.5 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-white truncate">
                    {course.title}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-white shrink-0" aria-hidden="true" />
                </div>

                {/* Hover & keyboard-focus purple card overlay */}
                <div
                  className="absolute inset-0 bg-[#AE54C6]/90 p-3 sm:p-4 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-200 motion-reduce:transition-none flex"
                >
                  <div className="w-full h-full border border-white/75 flex flex-col items-center justify-center text-center px-3 gap-2">
                    <span className="font-display text-sm sm:text-base font-extrabold uppercase tracking-wider text-white">
                      {course.title}
                    </span>
                    <span className="text-xs sm:text-sm font-medium text-white/90">
                      {subline}
                    </span>
                    <span
                      className="mt-1 w-9 h-9 rounded-full border border-white/85 flex items-center justify-center text-white"
                      aria-hidden="true"
                    >
                      <ArrowRight className="w-4 h-4" />
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
