"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { CatalogueCourseCard } from "@/components/CatalogueCourseCard";
import { useLMS } from "@/context/LMSContext";
import type { CourseLevel, LMSCourse } from "@/types/lms";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  List,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Star,
  X
} from "lucide-react";

// /courses in the style of the owner's reference (the LMS theme's "All
// Courses" page): a breadcrumb band, "All Courses" with search and a
// grid/list switch, course cards, and a filter sidebar with counts. Our
// palette and fonts; every filter and count comes from the real catalogue.
// The filters render once: a sidebar from lg up, a full-screen panel
// opened by the "Filters" button below that.

type View = "grid" | "list";
type SortOption = "popular" | "rated" | "newest" | "price_asc" | "price_desc";
type LengthId = "UNDER_2H" | "2_TO_5H" | "OVER_5H";
type PriceId = "UNDER_75K" | "75K_TO_100K" | "OVER_100K";

const PAGE_SIZE = 8;
const VIEW_KEY = "bems_courses_view";

const LEVELS: CourseLevel[] = ["Beginner", "Intermediate", "Advanced"];

const LENGTHS: { id: LengthId; label: string; test: (mins: number) => boolean }[] = [
  { id: "UNDER_2H", label: "Under 2 hrs", test: (m) => m > 0 && m < 120 },
  { id: "2_TO_5H", label: "2–5 hrs", test: (m) => m >= 120 && m <= 300 },
  { id: "OVER_5H", label: "5+ hrs", test: (m) => m > 300 }
];

const PRICES: { id: PriceId; label: string; test: (naira: number) => boolean }[] = [
  { id: "UNDER_75K", label: "Under ₦75,000", test: (n) => n < 75000 },
  { id: "75K_TO_100K", label: "₦75,000 – ₦100,000", test: (n) => n >= 75000 && n <= 100000 },
  { id: "OVER_100K", label: "Over ₦100,000", test: (n) => n > 100000 }
];

const RATINGS = [4.5, 4, 3];

const levelOf = (c: LMSCourse) => c.level || "Beginner";
const minutesOf = (c: LMSCourse) => c.stats?.totalMinutes ?? 0;
const ratingOf = (c: LMSCourse) =>
  c.stats?.rating && c.stats.rating.count > 0 ? c.stats.rating.average ?? null : null;

function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="pb-6 mb-6 border-b border-[#EEEAF4]">
      <legend className="font-display text-base font-bold text-[#24292D] mb-3">{title}</legend>
      <div className="space-y-2.5">{children}</div>
    </fieldset>
  );
}

function FilterOption({
  type = "checkbox",
  name,
  checked,
  onChange,
  count,
  children
}: {
  type?: "checkbox" | "radio";
  name: string;
  checked: boolean;
  onChange: () => void;
  count: number;
  children: React.ReactNode;
}) {
  return (
    <label className="flex items-center justify-between gap-3 text-sm cursor-pointer group">
      <span className="flex items-center gap-2.5 min-w-0">
        <input
          type={type}
          name={name}
          checked={checked}
          onChange={onChange}
          className="w-4 h-4 shrink-0 accent-[#AE54C6] cursor-pointer"
        />
        <span
          className={`truncate ${
            checked ? "text-[#303654] font-semibold" : "text-[#645F80] group-hover:text-[#303654]"
          }`}
        >
          {children}
        </span>
      </span>
      <span
        aria-hidden="true"
        className={`text-xs tabular-nums ${checked ? "text-[#303654] font-semibold" : "text-[#747579]"}`}
      >
        {count}
      </span>
    </label>
  );
}

function Stars({ value }: { value: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={`w-3.5 h-3.5 ${
            i <= Math.floor(value)
              ? "text-amber-400 fill-amber-400"
              : i - 0.5 <= value
                ? "text-amber-400 fill-amber-200"
                : "text-slate-300"
          }`}
        />
      ))}
    </span>
  );
}

export default function CoursesCatalogPage() {
  const { courses } = useLMS();
  const [searchQuery, setSearchQuery] = useState("");
  const [tutors, setTutors] = useState<string[]>([]);
  const [levels, setLevels] = useState<CourseLevel[]>([]);
  const [lengths, setLengths] = useState<LengthId[]>([]);
  const [prices, setPrices] = useState<PriceId[]>([]);
  const [minRating, setMinRating] = useState<number | null>(null);
  const [sortBy, setSortBy] = useState<SortOption>("popular");
  const [view, setView] = useState<View>("list");
  // The page number belongs to one set of filters; changing them shows page 1.
  const [pageState, setPageState] = useState({ key: "", page: 1 });
  const [filtersOpen, setFiltersOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const openRef = useRef<HTMLButtonElement>(null);

  // Browser-only state (?q= from the home page, the remembered layout) is
  // read after hydration so the server and first client render match.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("q");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (q) setSearchQuery(q);
    try {
      const saved = window.localStorage.getItem(VIEW_KEY);
      if (saved === "grid" || saved === "list") setView(saved);
    } catch {
      // storage unavailable; keep the default view
    }
  }, []);

  // The phone filter panel: focus its close button, close on Escape.
  useEffect(() => {
    if (!filtersOpen) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setFiltersOpen(false);
        openRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [filtersOpen]);

  const closeFilters = () => {
    setFiltersOpen(false);
    openRef.current?.focus();
  };

  const chooseView = (v: View) => {
    setView(v);
    try {
      window.localStorage.setItem(VIEW_KEY, v);
    } catch {
      // storage unavailable; the choice lasts for this visit
    }
  };

  const filterKey = JSON.stringify([searchQuery, tutors, levels, lengths, prices, minRating, sortBy]);
  const page = pageState.key === filterKey ? pageState.page : 1;

  const tutorNames = useMemo(
    () => Array.from(new Set(courses.map((c) => c.tutor.trim()).filter(Boolean))),
    [courses]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = courses.filter((c) => {
      if (
        q &&
        !c.title.toLowerCase().includes(q) &&
        !c.tagline.toLowerCase().includes(q) &&
        !c.tutor.toLowerCase().includes(q)
      )
        return false;
      if (tutors.length && !tutors.includes(c.tutor.trim())) return false;
      if (levels.length && !levels.includes(levelOf(c))) return false;
      if (lengths.length && !LENGTHS.some((l) => lengths.includes(l.id) && l.test(minutesOf(c))))
        return false;
      if (prices.length && !PRICES.some((p) => prices.includes(p.id) && p.test(c.priceFull)))
        return false;
      if (minRating !== null && !((ratingOf(c) ?? -1) >= minRating)) return false;
      return true;
    });
    return [...list].sort((a, b) => {
      if (sortBy === "popular") return (b.stats?.students ?? 0) - (a.stats?.students ?? 0);
      if (sortBy === "rated") {
        const diff = (ratingOf(b) ?? -1) - (ratingOf(a) ?? -1);
        return diff || (b.stats?.rating?.count ?? 0) - (a.stats?.rating?.count ?? 0);
      }
      if (sortBy === "price_asc") return a.priceFull - b.priceFull;
      if (sortBy === "price_desc") return b.priceFull - a.priceFull;
      return 0;
    });
  }, [courses, searchQuery, tutors, levels, lengths, prices, minRating, sortBy]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const shown = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const activeFilterCount =
    tutors.length + levels.length + lengths.length + prices.length + (minRating !== null ? 1 : 0);
  const hasActiveFilters = searchQuery.trim().length > 0 || activeFilterCount > 0;

  const resetFilters = () => {
    setSearchQuery("");
    setTutors([]);
    setLevels([]);
    setLengths([]);
    setPrices([]);
    setMinRating(null);
  };

  const goToPage = (n: number) => {
    setPageState({ key: filterKey, page: n });
    document.getElementById("course-results")?.scrollIntoView({ block: "start" });
  };

  const count = (fn: (c: LMSCourse) => boolean) => courses.filter(fn).length;

  const viewButton = (v: View, label: string, Icon: typeof List) => (
    <button
      type="button"
      aria-pressed={view === v}
      aria-label={label}
      title={label}
      onClick={() => chooseView(v)}
      className={`p-2 rounded-lg cursor-pointer transition-colors ${
        view === v ? "bg-[#AE54C6] text-white" : "text-[#303654] hover:bg-[#F1E2F5]"
      }`}
    >
      <Icon aria-hidden="true" className="w-4 h-4" />
    </button>
  );

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#24292D]">
      <Navbar />

      <main className="flex-1">
        {/* Breadcrumb band */}
        <div className="bg-[#F4F2F8] border-b border-[#EEEAF4]">
          <nav aria-label="Breadcrumb" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <ol className="flex items-center gap-2 text-sm text-[#645F80]">
              <li>
                <Link href="/" className="hover:text-[#AE54C6] hover:underline">
                  Home
                </Link>
              </li>
              <li aria-hidden="true">
                <ChevronRight className="w-3.5 h-3.5" />
              </li>
              <li aria-current="page" className="text-[#303654] font-semibold">
                Courses
              </li>
            </ol>
          </nav>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
          <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_260px] lg:gap-12">
            {/* Results column */}
            <div className="min-w-0">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
                <div>
                  <h1 className="font-display text-3xl sm:text-4xl font-black text-[#24292D] tracking-tight">
                    All Courses
                  </h1>
                  <p className="mt-1.5 text-sm text-[#645F80]">
                    Self-paced, with free preview lessons and tutor feedback.
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <form
                    role="search"
                    aria-label="Search courses"
                    onSubmit={(e) => e.preventDefault()}
                    className="flex-1 sm:flex-none flex items-center border-b-2 border-[#303654]/70 focus-within:border-[#AE54C6]"
                  >
                    <label htmlFor="catalogue-search" className="sr-only">
                      Search by course title, topic, or tutor
                    </label>
                    <input
                      id="catalogue-search"
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search"
                      className="w-full sm:w-56 bg-transparent py-2 text-sm text-[#24292D] placeholder:text-[#747579] focus:outline-none [&::-webkit-search-cancel-button]:hidden"
                    />
                    {searchQuery ? (
                      <button
                        type="button"
                        onClick={() => setSearchQuery("")}
                        aria-label="Clear search"
                        className="p-1 text-[#645F80] hover:text-[#303654] cursor-pointer"
                      >
                        <X aria-hidden="true" className="w-4 h-4" />
                      </button>
                    ) : (
                      <Search aria-hidden="true" className="w-4 h-4 text-[#303654]" />
                    )}
                  </form>
                  <div className="flex items-center gap-1" role="group" aria-label="Layout">
                    {viewButton("grid", "Grid view", LayoutGrid)}
                    {viewButton("list", "List view", List)}
                  </div>
                </div>
              </div>

              <div
                id="course-results"
                className="scroll-mt-24 flex flex-wrap items-center justify-between gap-3 mb-6"
              >
                <p className="text-sm text-[#645F80]" aria-live="polite">
                  Showing <span className="font-semibold text-[#303654]">{filtered.length}</span> of{" "}
                  {courses.length} {courses.length === 1 ? "course" : "courses"}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    ref={openRef}
                    type="button"
                    aria-expanded={filtersOpen}
                    aria-controls="course-filters"
                    onClick={() => setFiltersOpen(true)}
                    className="lg:hidden inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E5C8ED] text-xs font-bold text-[#303654] cursor-pointer"
                  >
                    <SlidersHorizontal aria-hidden="true" className="w-3.5 h-3.5 text-[#AE54C6]" />
                    Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
                  </button>
                  <label htmlFor="catalogue-sort" className="sr-only">
                    Sort courses
                  </label>
                  <select
                    id="catalogue-sort"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortOption)}
                    className="px-3 py-2 rounded-lg border border-[#E5C8ED] bg-white text-xs font-bold text-[#303654] focus:outline-none focus:ring-2 focus:ring-[#AE54C6]"
                  >
                    <option value="popular">Most popular</option>
                    <option value="rated">Highest rated</option>
                    <option value="newest">Newest</option>
                    <option value="price_asc">Price: low to high</option>
                    <option value="price_desc">Price: high to low</option>
                  </select>
                </div>
              </div>

              {courses.length === 0 ? (
                <div className={view === "grid" ? "grid grid-cols-1 sm:grid-cols-2 gap-6" : "space-y-6"}>
                  {[0, 1, 2, 3].map((i) => (
                    <div key={i} className="rounded-2xl border border-[#EEEAF4] overflow-hidden animate-pulse">
                      <div className="aspect-[16/10] bg-slate-100" />
                      <div className="p-5 space-y-3">
                        <div className="h-3 w-1/3 bg-slate-100 rounded" />
                        <div className="h-4 w-3/4 bg-slate-100 rounded" />
                        <div className="h-3 w-1/2 bg-slate-100 rounded" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : filtered.length === 0 ? (
                <div className="rounded-2xl border border-[#EEEAF4] bg-[#FAF8FF] p-10 text-center space-y-4">
                  <h2 className="font-display text-lg font-black text-[#303654]">
                    No courses match those filters
                  </h2>
                  <p className="text-sm text-[#645F80] max-w-md mx-auto">
                    Try clearing your search or some of the filters.
                  </p>
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#AE54C6] text-white text-xs font-bold cursor-pointer"
                    >
                      <RotateCcw aria-hidden="true" className="w-3.5 h-3.5" /> Reset filters
                    </button>
                  )}
                </div>
              ) : (
                <ul
                  aria-label="Courses"
                  className={view === "grid" ? "grid grid-cols-1 sm:grid-cols-2 gap-6" : "space-y-6"}
                >
                  {shown.map((course, i) => (
                    <li key={course.id} className="flex [&>article]:w-full">
                      <CatalogueCourseCard course={course} view={view} eagerImage={i < 2} />
                    </li>
                  ))}
                </ul>
              )}

              {pageCount > 1 && (
                <nav aria-label="Course pages" className="mt-10 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => goToPage(currentPage - 1)}
                    disabled={currentPage === 1}
                    aria-label="Previous page"
                    className="w-10 h-10 rounded-full border border-[#E8E4F0] flex items-center justify-center text-[#303654] disabled:opacity-40 hover:border-[#AE54C6] cursor-pointer disabled:cursor-default"
                  >
                    <ChevronLeft aria-hidden="true" className="w-4 h-4" />
                  </button>
                  {Array.from({ length: pageCount }, (_, i) => i + 1).map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => goToPage(n)}
                      aria-current={n === currentPage ? "page" : undefined}
                      aria-label={`Page ${n}`}
                      className={`w-10 h-10 rounded-full text-sm font-bold cursor-pointer ${
                        n === currentPage
                          ? "bg-[#303654] text-white"
                          : "border border-[#E8E4F0] text-[#303654] hover:border-[#AE54C6]"
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => goToPage(currentPage + 1)}
                    disabled={currentPage === pageCount}
                    aria-label="Next page"
                    className="w-10 h-10 rounded-full border border-[#E8E4F0] flex items-center justify-center text-[#303654] disabled:opacity-40 hover:border-[#AE54C6] cursor-pointer disabled:cursor-default"
                  >
                    <ChevronRight aria-hidden="true" className="w-4 h-4" />
                  </button>
                </nav>
              )}

              {/* Payment plans */}
              <div className="mt-12 rounded-2xl bg-[#FAF8FF] border border-[#F1E2F5] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-base font-black text-[#303654]">
                    Pay in full or spread tuition in 3 parts
                  </h2>
                  <p className="text-xs sm:text-sm text-[#645F80]">
                    Start with a deposit today, then two parts at 30 and 60 days, or save by
                    paying in full.
                  </p>
                </div>
                <Link
                  href="/subscriptions"
                  className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#303654] text-white text-xs font-bold shrink-0"
                >
                  <span>Compare payment plans</span>
                  <ArrowRight aria-hidden="true" className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            {/* Filters: a sidebar from lg up; a full-screen panel below that. */}
            <aside
              id="course-filters"
              aria-label="Course filters"
              className={
                filtersOpen
                  ? "fixed inset-0 z-50 bg-white overflow-y-auto px-5 pb-6 lg:static lg:z-auto lg:overflow-visible lg:p-0"
                  : "hidden lg:block"
              }
            >
              <div className="lg:hidden sticky top-0 bg-white flex items-center justify-between py-4 mb-4 border-b border-[#EEEAF4]">
                <h2 className="font-display text-lg font-black text-[#303654]">Filters</h2>
                <button
                  ref={closeRef}
                  type="button"
                  onClick={closeFilters}
                  aria-label="Close filters"
                  className="p-2 rounded-lg text-[#303654] hover:bg-[#F1E2F5] cursor-pointer"
                >
                  <X aria-hidden="true" className="w-5 h-5" />
                </button>
              </div>

              {tutorNames.length > 0 && (
                <FilterGroup title="Instructors">
                  {tutorNames.map((name) => (
                    <FilterOption
                      key={name}
                      name="tutor"
                      checked={tutors.includes(name)}
                      onChange={() => setTutors((t) => toggle(t, name))}
                      count={count((c) => c.tutor.trim() === name)}
                    >
                      {name}
                    </FilterOption>
                  ))}
                </FilterGroup>
              )}

              <FilterGroup title="Level">
                <FilterOption
                  name="level"
                  checked={levels.length === 0}
                  onChange={() => setLevels([])}
                  count={courses.length}
                >
                  All levels
                </FilterOption>
                {LEVELS.map((lvl) => (
                  <FilterOption
                    key={lvl}
                    name="level"
                    checked={levels.includes(lvl)}
                    onChange={() => setLevels((l) => toggle(l, lvl))}
                    count={count((c) => levelOf(c) === lvl)}
                  >
                    {lvl}
                  </FilterOption>
                ))}
              </FilterGroup>

              <FilterGroup title="Length">
                {LENGTHS.map((len) => (
                  <FilterOption
                    key={len.id}
                    name="length"
                    checked={lengths.includes(len.id)}
                    onChange={() => setLengths((l) => toggle(l, len.id))}
                    count={count((c) => len.test(minutesOf(c)))}
                  >
                    {len.label}
                  </FilterOption>
                ))}
              </FilterGroup>

              <FilterGroup title="Price">
                <FilterOption
                  name="price"
                  checked={prices.length === 0}
                  onChange={() => setPrices([])}
                  count={courses.length}
                >
                  All prices
                </FilterOption>
                {PRICES.map((p) => (
                  <FilterOption
                    key={p.id}
                    name="price"
                    checked={prices.includes(p.id)}
                    onChange={() => setPrices((l) => toggle(l, p.id))}
                    count={count((c) => p.test(c.priceFull))}
                  >
                    {p.label}
                  </FilterOption>
                ))}
              </FilterGroup>

              <FilterGroup title="Review">
                <FilterOption
                  type="radio"
                  name="rating"
                  checked={minRating === null}
                  onChange={() => setMinRating(null)}
                  count={courses.length}
                >
                  Any rating
                </FilterOption>
                {RATINGS.map((r) => (
                  <FilterOption
                    key={r}
                    type="radio"
                    name="rating"
                    checked={minRating === r}
                    onChange={() => setMinRating(r)}
                    count={count((c) => (ratingOf(c) ?? -1) >= r)}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Stars value={r} />
                      <span>{r} stars &amp; up</span>
                    </span>
                  </FilterOption>
                ))}
              </FilterGroup>

              <div className="flex items-center justify-between gap-3">
                {hasActiveFilters ? (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#AE54C6] hover:underline cursor-pointer"
                  >
                    <RotateCcw aria-hidden="true" className="w-3.5 h-3.5" /> Clear all filters
                  </button>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  onClick={closeFilters}
                  className="lg:hidden px-4 py-2.5 rounded-xl bg-[#AE54C6] text-white text-sm font-bold cursor-pointer"
                >
                  Show {filtered.length} {filtered.length === 1 ? "course" : "courses"}
                </button>
              </div>
            </aside>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
