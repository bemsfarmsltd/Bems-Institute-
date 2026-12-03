"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { ChevronRight, ShoppingBag, Star, Trash2 } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { useCartLines } from "@/lib/cart";
import { getCourseCover } from "@/lib/course-covers";
import { formatCourseHours } from "@/components/CourseCard";

export default function CartPage() {
  const { lines, payable, remove, setPlan, dueToday, total } = useCartLines();

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#24292D]">
      <Navbar />

      <main className="flex-1">
        {/* Header band with breadcrumb */}
        <section className="bg-[#FAF8FF] border-b border-[#EFEAF7] py-8 md:py-10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs font-semibold text-[#645F80] mb-3">
              <Link href="/courses" className="hover:text-[#AE54C6] hover:underline">
                Courses
              </Link>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
              <span className="text-[#303654]" aria-current="page">
                Cart
              </span>
            </nav>

            <h1 className="font-display text-3xl sm:text-4xl font-black text-[#303654] tracking-tight">
              Shopping cart
            </h1>
            <p className="mt-1.5 text-sm text-[#645F80] font-medium">
              {lines.length} {lines.length === 1 ? "course" : "courses"} in cart
            </p>
          </div>
        </section>

        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
          {lines.length === 0 ? (
            <div className="max-w-md mx-auto text-center py-12 px-6 rounded-2xl border border-[#E8E4F0] bg-[#FAF8FF]">
              <div className="w-14 h-14 rounded-full bg-[#F6ECF9] text-[#AE54C6] flex items-center justify-center mx-auto mb-4">
                <ShoppingBag className="w-7 h-7" aria-hidden="true" />
              </div>
              <h2 className="font-display text-xl font-bold text-[#303654]">
                Your cart is empty
              </h2>
              <p className="mt-2 text-sm text-[#645F80]">
                Explore our self-paced courses and add one to get started.
              </p>
              <Link
                href="/courses"
                className="inline-flex items-center justify-center mt-6 px-6 py-3 rounded-xl bg-[#AE54C6] hover:bg-[#933EB0] text-white text-sm font-bold transition-colors motion-reduce:transition-none"
              >
                Browse courses
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-8 items-start">
              {/* Course rows */}
              <ul className="divide-y divide-[#E8E4F0] border-y border-[#E8E4F0]">
                {lines.map((line) => {
                  const { item, course, blocked } = line;
                  const cover = getCourseCover(course.slug);
                  const lessons =
                    course.stats?.lessons ??
                    course.modules.reduce((sum, m) => sum + m.lessons.length, 0);
                  const hours = formatCourseHours(course.stats?.totalMinutes, course.duration);
                  const level = course.level ?? "Beginner";
                  const rating = course.stats?.rating;
                  const hasRating = Boolean(
                    rating && rating.count > 0 && rating.average != null
                  );

                  return (
                    <li
                      key={course.id}
                      className="py-5 flex flex-col sm:flex-row gap-4 sm:gap-5 items-start"
                    >
                      <Link
                        href={`/courses/${course.slug}`}
                        className="relative w-full sm:w-40 aspect-[16/10] rounded-xl overflow-hidden bg-slate-100 shrink-0 border border-[#E8E4F0]"
                      >
                        <Image
                          src={cover.src}
                          alt={cover.alt}
                          fill
                          sizes="(min-width: 640px) 160px, 100vw"
                          className="object-cover object-center"
                        />
                      </Link>

                      <div className="flex-1 min-w-0 w-full">
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                          <div className="min-w-0">
                            <Link
                              href={`/courses/${course.slug}`}
                              className="font-display text-base sm:text-lg font-bold text-[#303654] hover:text-[#AE54C6] hover:underline"
                            >
                              {course.title}
                            </Link>
                            <p className="text-xs text-[#645F80] mt-0.5">
                              By {course.tutor}
                            </p>

                            {hasRating && (
                              <div className="flex items-center gap-1 mt-1 text-xs font-bold text-[#303654]">
                                <Star
                                  className="w-3.5 h-3.5 text-amber-400 fill-amber-400"
                                  aria-hidden="true"
                                />
                                <span>{rating!.average!.toFixed(1)}</span>
                                <span className="font-normal text-[#645F80]">
                                  ({rating!.count})
                                </span>
                              </div>
                            )}

                            <p className="text-xs text-[#645F80] mt-1">
                              {hours} · {lessons} {lessons === 1 ? "lesson" : "lessons"} · {level}
                            </p>
                          </div>

                          {/* Price or blocked message */}
                          <div className="sm:text-right shrink-0">
                            {blocked ? (
                              <p className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 max-w-[220px]">
                                {blocked}
                              </p>
                            ) : (
                              <p className="font-display text-lg font-black text-[#303654]">
                                ₦{line.dueToday.toLocaleString("en-NG")}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Plan choice + Remove */}
                        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3">
                          {!blocked ? (
                            <fieldset className="flex flex-wrap gap-2">
                              <legend className="sr-only">
                                Payment plan for {course.title}
                              </legend>
                              <button
                                type="button"
                                onClick={() => setPlan(item.courseId, "full")}
                                aria-pressed={item.plan === "full"}
                                className={`px-3 py-1.5 rounded-lg border text-xs font-bold transition-colors motion-reduce:transition-none cursor-pointer ${
                                  item.plan === "full"
                                    ? "bg-[#303654] border-[#303654] text-white"
                                    : "bg-white border-[#D9D3E6] text-[#303654] hover:border-[#AE54C6]"
                                }`}
                              >
                                Pay in full ₦{course.priceFull.toLocaleString("en-NG")}
                              </button>
                              <button
                                type="button"
                                onClick={() => setPlan(item.courseId, "installment")}
                                aria-pressed={item.plan === "installment"}
                                className={`px-3 py-1.5 rounded-lg border text-xs font-bold transition-colors motion-reduce:transition-none cursor-pointer ${
                                  item.plan === "installment"
                                    ? "bg-[#303654] border-[#303654] text-white"
                                    : "bg-white border-[#D9D3E6] text-[#303654] hover:border-[#AE54C6]"
                                }`}
                              >
                                3 parts: ₦{course.deposit.toLocaleString("en-NG")} today, ₦
                                {course.priceParts.toLocaleString("en-NG")} in all
                              </button>
                            </fieldset>
                          ) : (
                            <span />
                          )}

                          <button
                            type="button"
                            onClick={() => remove(item.courseId)}
                            aria-label={`Remove ${course.title}`}
                            className="inline-flex items-center gap-1 text-xs font-bold text-red-700 hover:text-red-800 hover:underline cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Remove</span>
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>

              {/* Order summary */}
              <aside
                aria-label="Order details"
                className="rounded-2xl border border-[#E8E4F0] bg-[#FAF8FF] p-6 space-y-4 lg:sticky lg:top-24"
              >
                <h2 className="font-display text-lg font-extrabold text-[#303654]">
                  Order details
                </h2>

                <div className="space-y-2.5 text-sm border-b border-[#E8E4F0] pb-4">
                  <div className="flex items-center justify-between text-[#645F80]">
                    <span>Courses</span>
                    <span className="font-semibold text-[#303654]">
                      {payable.length}
                    </span>
                  </div>

                  {total !== dueToday && (
                    <div className="flex items-center justify-between text-[#645F80]">
                      <span>Total for these courses</span>
                      <span className="font-semibold text-[#303654]">
                        ₦{total.toLocaleString("en-NG")}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-bold text-[#303654]">
                    Pay today
                  </span>
                  <span className="font-display text-2xl font-black text-[#303654]">
                    ₦{dueToday.toLocaleString("en-NG")}
                  </span>
                </div>

                {payable.length > 0 ? (
                  <Link
                    href="/checkout"
                    className="flex items-center justify-center w-full py-3 rounded-xl bg-[#AE54C6] hover:bg-[#933EB0] text-white text-sm font-bold transition-colors motion-reduce:transition-none"
                  >
                    Proceed to checkout
                  </Link>
                ) : (
                  <p className="text-xs text-amber-800 font-medium">
                    Remove blocked courses above or check your dashboard to continue.
                  </p>
                )}
              </aside>
            </div>
          )}
        </section>
      </main>

      <Footer />
    </div>
  );
}
