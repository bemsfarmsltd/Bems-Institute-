"use client";

import React from "react";
import { Search, MonitorPlay, CreditCard, GraduationCap } from "lucide-react";

// "How BEMS works" as a vertical timeline (the owner's reference: the LMS
// theme's "Our process"), in our palette and fonts. Steps alternate left and
// right of a centre line on larger screens; on phones the line runs down the
// left with every step to its right.
const STEPS = [
  {
    step: "01",
    title: "Find a course",
    description: "Search self-paced tech tracks by skill, level and length to match your goal.",
    Icon: Search
  },
  {
    step: "02",
    title: "Watch a free preview",
    description: "Try real preview lessons from the syllabus right away, no sign-in needed.",
    Icon: MonitorPlay
  },
  {
    step: "03",
    title: "Pay in full or in 3 parts",
    description: "Save 12% upfront, or start with a deposit and pay the rest 30 and 60 days later.",
    Icon: CreditCard
  },
  {
    step: "04",
    title: "Learn at your own pace",
    description: "Study on your schedule with tutor feedback, optional live sessions and a QR-verified certificate.",
    Icon: GraduationCap
  }
];

function EndDot() {
  return (
    <span
      aria-hidden="true"
      className="absolute left-[11px] md:left-1/2 md:-translate-x-1/2 w-[18px] h-[18px] rounded-full bg-[#AE54C6] ring-[6px] ring-[#F1E2F5]"
    />
  );
}

export function HowItWorksSection() {
  return (
    <section id="how-it-works" className="scroll-mt-24 py-14 md:py-20 bg-[#FAF8FF] border-y border-[#F1E2F5]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12 sm:mb-16">
          <h2 className="font-display text-2xl sm:text-4xl font-black text-[#303654] tracking-tight">
            How BEMS works
          </h2>
          <span aria-hidden="true" className="block w-14 h-1 rounded-full bg-[#AE54C6] mx-auto mt-4" />
        </div>

        <div className="relative">
          {/* The line: down the left on phones, down the middle from md up. */}
          <span
            aria-hidden="true"
            className="absolute top-2 bottom-2 left-[17px] md:left-1/2 md:-translate-x-1/2 w-1.5 rounded-full bg-[#F1E2F5]"
          />
          <div className="relative h-6 mb-6">
            <EndDot />
          </div>

          <ol className="relative space-y-10 md:space-y-0">
            {STEPS.map(({ step, title, description, Icon }, i) => {
              const left = i % 2 === 0;
              return (
                <li
                  key={step}
                  className={`relative md:grid md:grid-cols-2 md:gap-16 ${i > 0 ? "md:-mt-10" : ""}`}
                >
                  {/* Step marker on the line */}
                  <span
                    aria-hidden="true"
                    className="absolute top-3 left-[7px] md:left-1/2 md:-translate-x-1/2 w-[26px] h-[26px] rounded-full bg-white border-[5px] border-[#F1E2F5]"
                  />

                  <div
                    className={`pl-14 md:pl-0 ${
                      left ? "md:col-start-1 md:text-right md:pr-4" : "md:col-start-2 md:pl-4"
                    }`}
                  >
                    <p className="font-display text-3xl sm:text-4xl font-black text-[#AE54C6] leading-none">
                      Step {step}
                    </p>
                    <h3 className="mt-3 text-lg sm:text-xl font-bold text-[#303654]">{title}</h3>
                    <span
                      aria-hidden="true"
                      className={`block h-px bg-[#E5C8ED] mt-5 mb-5 w-full max-w-[280px] ${left ? "md:ml-auto" : ""}`}
                    />
                    <div className={`flex items-start gap-4 ${left ? "md:flex-row-reverse" : ""}`}>
                      <Icon aria-hidden="true" className="w-9 h-9 shrink-0 text-[#AE54C6]" strokeWidth={1.5} />
                      <p className="text-sm sm:text-[15px] text-[#645F80] leading-relaxed max-w-md">{description}</p>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>

          <div className="relative h-6 mt-10">
            <EndDot />
          </div>
        </div>
      </div>
    </section>
  );
}
