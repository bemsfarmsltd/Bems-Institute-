"use client";

import React from "react";
import { PlayCircle, MessageSquareCheck, MapPin, ShieldCheck } from "lucide-react";

const FEATURES = [
  {
    title: "Self-paced video lessons",
    description: "Watch HD lessons whenever your schedule allows and track your finish date.",
    Icon: PlayCircle,
    bg: "bg-[#F7EDF9]",
    color: "text-[#AE54C6]"
  },
  {
    title: "Tutor feedback on real projects",
    description: "Build milestone projects and a final capstone reviewed by your course tutor.",
    Icon: MessageSquareCheck,
    bg: "bg-[#FEF6E0]",
    color: "text-[#B45309]"
  },
  {
    title: "Optional live sessions",
    description: "Join live Q&A and lab support at our Umuahia hub or online.",
    Icon: MapPin,
    bg: "bg-[#E5F5F7]",
    color: "text-[#0E7490]"
  },
  {
    title: "QR-verified certificate",
    description: "Graduate with a verifiable BEMS credential employers can check in one scan.",
    Icon: ShieldCheck,
    bg: "bg-emerald-50",
    color: "text-emerald-700"
  }
];

export function HomeFeaturesSection() {
  return (
    <section className="py-12 md:py-16 bg-[#FAF8FF] border-y border-[#F1E2F5]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <span className="text-xs font-extrabold uppercase tracking-wider text-[#AE54C6] block mb-1.5">
            Built for practical outcomes
          </span>
          <h2 className="text-2xl sm:text-4xl font-extrabold text-[#24292D] tracking-tight">
            Why learn with BEMS
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
          {FEATURES.map(({ title, description, Icon, bg, color }) => (
            <div
              key={title}
              className="m-lift bg-white rounded-2xl border border-[#F1E2F5] p-6 shadow-2xs space-y-3"
            >
              <div className={`w-12 h-12 rounded-2xl ${bg} ${color} flex items-center justify-center`}>
                <Icon className="w-6 h-6" />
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
