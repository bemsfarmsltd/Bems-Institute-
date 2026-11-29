"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { CourseCard } from "@/components/CourseCard";
import { useLMS } from "@/context/LMSContext";
import type { CourseLevel } from "@/types/lms";
import { ArrowRight, RotateCcw, Search, SlidersHorizontal, X } from "lucide-react";

type LevelFilter = "ALL" | CourseLevel;
type LengthFilter = "ALL" | "UNDER_2H" | "2_TO_5H" | "OVER_5H";
type SortOption = "popular" | "rated" | "newest" | "price_asc" | "price_desc";

const LEVEL_OPTIONS: { id: LevelFilter; label: string }[] = [
  { id: "ALL", label: "All levels" },
  { id: "Beginner", label: "Beginner" },
  { id: "Intermediate", label: "Intermediate" },
  { id: "Advanced", label: "Advanced" }
];

const LENGTH_OPTIONS: { id: LengthFilter; label: string }[] = [
  { id: "ALL", label: "Any length" },
  { id: "UNDER_2H", label: "Under 2 hrs" },
  { id: "2_TO_5H", label: "2–5 hrs" },
  { id: "OVER_5H", label: "5+ hrs" }
];

export default function CoursesCatalogPage() {
  const { courses } = useLMS();
  const [searchQuery, setSearchQuery] = useState("");
  const [levelFilter, setLevelFilter] = useState<LevelFilter>("ALL");
  const [lengthFilter, setLengthFilter] = useState<LengthFilter>("ALL");
  const [sortBy, setSortBy] = useState<SortOption>("popular");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const q = new URLSearchParams(window.location.search).get("q");
    if (q) setSearchQuery(q);
  }, []);

  const filteredAndSorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const filtered = courses.filter((course) => {
      if (q) {
        const matchesText =
          course.title.toLowerCase().includes(q) ||
          course.tagline.toLowerCase().includes(q) ||
          course.tutor.toLowerCase().includes(q);
        if (!matchesText) return false;
      }

      const level = course.level || "Beginner";
      if (levelFilter !== "ALL" && level !== levelFilter) {
        return false;
      }

      if (lengthFilter !== "ALL") {
        const mins = course.stats?.totalMinutes ?? 0;
        if (lengthFilter === "UNDER_2H" && !(mins > 0 && mins < 120)) return false;
        if (lengthFilter === "2_TO_5H" && !(mins >= 120 && mins <= 300)) return false;
        if (lengthFilter === "OVER_5H" && !(mins > 300)) return false;
      }

      return true;
    });

    const copy = [...filtered];
    copy.sort((a, b) => {
      if (sortBy === "popular") {
        return (b.stats?.students ?? 0) - (a.stats?.students ?? 0);
      }
      if (sortBy === "rated") {
        const ra = a.stats?.rating?.average ?? -1;
        const rb = b.stats?.rating?.average ?? -1;
        if (rb !== ra) return rb - ra;
        return (b.stats?.rating?.count ?? 0) - (a.stats?.rating?.count ?? 0);
      }
      if (sortBy === "price_asc") {
        return a.priceFull - b.priceFull;
      }
      if (sortBy === "price_desc") {
        return b.priceFull - a.priceFull;
      }
      return 0;
    });

    return copy;
  }, [courses, searchQuery, levelFilter, lengthFilter, sortBy]);

  const hasActiveFilters =
    searchQuery.trim().length > 0 || levelFilter !== "ALL" || lengthFilter !== "ALL";

  const resetFilters = () => {
    setSearchQuery("");
    setLevelFilter("ALL");
    setLengthFilter("ALL");
    setSortBy("popular");
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8FF] text-[#24292D]">
      <Navbar />

      <main className="flex-1">
        {/* Search Header */}
        <section className="bg-white border-b border-[#F1E2F5] py-10 sm:py-14">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl mx-auto text-center space-y-3 mb-7">
              <span className="inline-block text-xs font-extrabold uppercase tracking-wider text-[#AE54C6]">
                Self-paced BEMS courses
              </span>
              <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-black text-[#303654] tracking-tight">
                What do you want to learn?
              </h1>
              <p className="text-sm sm:text-base text-[#645F80]">
                Enrol any time, watch free preview lessons first, and learn at your own pace with
                tutor feedback and optional live sessions.
              </p>
            </div>

            <form
              onSubmit={(e) => e.preventDefault()}
              role="search"
              aria-label="Search courses"
              className="max-w-2xl mx-auto bg-[#FAF8FF] rounded-2xl p-2 border border-[#E5C8ED] shadow-xs flex items-center gap-2"
            >
              <Search className="w-5 h-5 text-[#AE54C6] ml-3 shrink-0" aria-hidden="true" />
              <label htmlFor="catalogue-search" className="sr-only">
                Search by course title, topic, or tutor
              </label>
              <input
                id="catalogue-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by course title, skill, or tutor…"
                className="flex-1 min-w-0 bg-transparent px-2 py-2.5 text-sm text-[#24292D] placeholder:text-[#747579] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                  className="p-2 rounded-lg text-[#645F80] hover:text-[#303654] hover:bg-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </form>
          </div>
        </section>

        {/* Filters + Grid */}
        <section className="py-8 sm:py-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            {/* Filter & Sort Controls */}
            <div className="bg-white rounded-2xl border border-[#F1E2F5] p-4 sm:p-5 space-y-4 shadow-2xs">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by level">
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#645F80] mr-1">
                      <SlidersHorizontal className="w-3.5 h-3.5 text-[#AE54C6]" />
                      Level:
                    </span>
                    {LEVEL_OPTIONS.map((opt) => {
                      const active = levelFilter === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setLevelFilter(opt.id)}
                          className={`m-press px-3 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                            active
                              ? "bg-[#303654] text-white border-[#303654]"
                              : "bg-[#FAF8FF] text-[#303654] border-[#F1E2F5] hover:border-[#AE54C6]"
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by length">
                    <span className="text-xs font-bold text-[#645F80] mr-1">Length:</span>
                    {LENGTH_OPTIONS.map((opt) => {
                      const active = lengthFilter === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setLengthFilter(opt.id)}
                          className={`m-press px-3 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                            active
                              ? "bg-[#AE54C6] text-white border-[#AE54C6]"
                              : "bg-[#FAF8FF] text-[#303654] border-[#F1E2F5] hover:border-[#AE54C6]"
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100">
                  <div className="text-xs font-bold text-[#645F80]">
                    Showing{" "}
                    <span className="text-[#303654]">{filteredAndSorted.length}</span> of{" "}
                    {courses.length} {courses.length === 1 ? "course" : "courses"}
                  </div>

                  <div className="flex items-center gap-2">
                    <label htmlFor="catalogue-sort" className="text-xs font-bold text-[#645F80]">
                      Sort:
                    </label>
                    <select
                      id="catalogue-sort"
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as SortOption)}
                      className="px-3 py-2 rounded-xl border border-[#E5C8ED] bg-[#FAF8FF] text-xs font-bold text-[#303654] focus:outline-none focus:ring-2 focus:ring-[#AE54C6]"
                    >
                      <option value="popular">Most popular</option>
                      <option value="rated">Highest rated</option>
                      <option value="newest">Newest</option>
                      <option value="price_asc">Price: low to high</option>
                      <option value="price_desc">Price: high to low</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>

            {/* Course Grid */}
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
            ) : filteredAndSorted.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#F1E2F5] p-10 text-center space-y-4">
                <h2 className="text-lg font-black text-[#303654]">No courses match those filters</h2>
                <p className="text-sm text-[#645F80] max-w-md mx-auto">
                  Try clearing your search or switching back to all levels and lengths.
                </p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="m-press inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#AE54C6] text-white text-xs font-bold cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Reset filters
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {filteredAndSorted.map((course, idx) => (
                  <CourseCard key={course.id} course={course} eagerImage={idx < 4} />
                ))}
              </div>
            )}

            {/* Tuition plan link */}
            <div className="bg-white rounded-2xl border border-[#F1E2F5] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-black text-[#303654]">
                  Pay in full or spread tuition in 3 parts
                </h2>
                <p className="text-xs sm:text-sm text-[#645F80]">
                  Start with a deposit today, then two parts at 30 and 60 days — or save 12% by
                  paying in full.
                </p>
              </div>
              <Link
                href="/subscriptions"
                className="m-press inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#303654] text-white text-xs font-bold shrink-0"
              >
                <span>Compare payment plans</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
