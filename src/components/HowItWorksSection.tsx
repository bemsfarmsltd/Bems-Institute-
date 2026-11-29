"use client";

import React from "react";
import { Compass, PlayCircle, CreditCard, Sparkles } from "lucide-react";

const STEPS = [
  {
    step: "01",
    title: "Find a course",
    description: "Search self-paced tech tracks by skill, level, and length to match your goal.",
    Icon: Compass,
    bg: "bg-[#F7EDF9]",
    color: "text-[#AE54C6]"
  },
  {
    step: "02",
    title: "Watch a free preview",
    description: "Try real preview lessons from the syllabus right away—no sign-in required.",
    Icon: PlayCircle,
    bg: "bg-emerald-50",
    color: "text-emerald-700"
  },
  {
    step: "03",
    title: "Pay in full or in 3 parts",
    description: "Save 12% upfront, or start with a deposit and pay 2 parts at 30 and 60 days.",
    Icon: CreditCard,
    bg: "bg-[#FEF6E0]",
    color: "text-[#B45309]"
  },
  {
    step: "04",
    title: "Learn at your own pace",
    description: "Study on your schedule with tutor feedback, optional live sessions, and a QR certificate.",
    Icon: Sparkles,
    bg: "bg-[#E5F5F7]",
    color: "text-[#0E7490]"
  }
];

export function HowItWorksSection() {
  return (
    <section className="py-14 md:py-20 bg-[#FAF8FF] border-y border-[#F1E2F5]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-10 sm:mb-12">
          <span className="text-xs font-extrabold uppercase tracking-wider text-[#AE54C6] block mb-1.5">
            Self-paced learning
          </span>
          <h2 className="text-2xl sm:text-4xl font-extrabold text-[#24292D] tracking-tight">
            How BEMS works
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
          {STEPS.map(({ step, title, description, Icon, bg, color }) => (
            <div
              key={step}
              className="m-lift bg-white rounded-2xl border border-[#F1E2F5] p-6 shadow-2xs flex flex-col gap-3"
            >
              <div className="flex items-center justify-between">
                <div className={`w-11 h-11 rounded-xl ${bg} ${color} flex items-center justify-center`}>
                  <Icon className="w-5 h-5" />
                </div>
                <span className="font-mono text-xs font-black text-[#C6BDD3]">{step}</span>
              </div>
              <h3 className="text-base font-extrabold text-[#303654]">{title}</h3>
              <p className="text-xs sm:text-sm text-[#645F80] leading-relaxed">{description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
