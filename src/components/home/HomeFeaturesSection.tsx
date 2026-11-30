"use client";

import React from "react";
import { PlayCircle, MessageSquareCheck, MapPin, ShieldCheck } from "lucide-react";

const FEATURES = [
  {
    title: "Self-paced video lessons",
    description: "Watch HD lessons whenever your schedule allows and track your finish date.",
    Icon: PlayCircle,
    circleClass: "bg-[#AE54C6] text-white"
  },
  {
    title: "Tutor feedback on real projects",
    description: "Build milestone projects and a final capstone reviewed by your course tutor.",
    Icon: MessageSquareCheck,
    circleClass: "bg-[#303654] text-white"
  },
  {
    title: "Optional live sessions",
    description: "Join live Q&A and lab support at our Umuahia hub or online.",
    Icon: MapPin,
    circleClass: "bg-[#F7C32E] text-[#303654]"
  },
  {
    title: "QR-verified certificate",
    description: "Graduate with a verifiable BEMS credential employers can check in one scan.",
    Icon: ShieldCheck,
    circleClass: "bg-[#933EB0] text-white"
  }
];

export function HomeFeaturesSection() {
  return (
    <section className="py-16 md:py-24 bg-[#FAF8FF]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-12 sm:mb-16">
          <h2 className="font-display text-2xl sm:text-4xl font-black text-[#303654] tracking-tight">
            Why learn with BEMS
          </h2>
          <div
            aria-hidden="true"
            className="w-16 h-1 rounded-full bg-[#AE54C6] mx-auto my-4"
          />
          <p className="text-sm sm:text-base text-[#645F80]">
            Everything you need to go from beginner to job-ready, at your own pace.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
          {FEATURES.map(({ title, description, Icon, circleClass }) => (
            <div key={title} className="text-center flex flex-col items-center space-y-4">
              <div
                aria-hidden="true"
                className={`w-24 h-24 sm:w-[120px] sm:h-[120px] rounded-full ${circleClass} flex items-center justify-center shadow-sm`}
              >
                <Icon className="w-10 h-10 sm:w-12 sm:h-12 stroke-[1.75]" />
              </div>
              <h3 className="text-base sm:text-lg font-extrabold text-[#303654]">{title}</h3>
              <p className="text-xs sm:text-sm text-[#645F80] leading-relaxed max-w-xs line-clamp-2">
                {description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
