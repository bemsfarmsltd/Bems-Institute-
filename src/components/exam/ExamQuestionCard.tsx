"use client";

import React from "react";
import type { ExamAnswerValue, ExamPaperQuestion } from "@/types/lms";

export function isExamQuestionAnswered(
  q: ExamPaperQuestion,
  val: ExamAnswerValue | undefined
): boolean {
  if (val === undefined || val === null) return false;
  if (q.type === "MULTIPLE") return Array.isArray(val) && val.length > 0;
  if (q.type === "SHORT_TEXT") return typeof val === "string" && val.trim().length > 0;
  return typeof val === "number";
}

export function ExamQuestionCard({
  question,
  index,
  total,
  value,
  onChange
}: {
  question: ExamPaperQuestion;
  index: number;
  total: number;
  value: ExamAnswerValue | undefined;
  onChange: (next: ExamAnswerValue) => void;
}) {
  const toggleMultiple = (optIndex: number) => {
    const current = Array.isArray(value) ? value : [];
    const exists = current.includes(optIndex);
    onChange(
      exists ? current.filter((i) => i !== optIndex) : [...current, optIndex]
    );
  };

  return (
    <div className="bg-white rounded-2xl border border-[#E8E4F0] p-5 sm:p-7 shadow-xs select-none">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <span className="text-xs font-extrabold uppercase tracking-wider text-[#AE54C6]">
          Question {index + 1} of {total}
        </span>
        <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-[#FAF8FF] border border-[#E8E4F0] text-[#303654]">
          {question.points} {question.points === 1 ? "mark" : "marks"}
        </span>
      </div>

      <h2 className="font-display text-lg sm:text-xl font-bold text-[#303654] leading-snug mb-5">
        {question.prompt}
      </h2>

      {question.imageUrl && (
        <div className="mb-5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={question.imageUrl}
            alt={`Question ${index + 1} illustration`}
            className="max-h-72 rounded-xl border border-[#E8E4F0] object-contain bg-slate-50"
          />
        </div>
      )}

      {question.type === "SHORT_TEXT" ? (
        <div>
          <label
            htmlFor={`exam-q-${question.id}`}
            className="block text-xs font-semibold text-[#645F80] mb-2"
          >
            Type your answer below:
          </label>
          <textarea
            id={`exam-q-${question.id}`}
            rows={4}
            value={typeof value === "string" ? value : ""}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Write your answer..."
            className="w-full rounded-xl border border-[#D9D3E6] bg-white px-4 py-3 text-sm text-[#24292D] select-text focus:outline-none focus:border-[#AE54C6] focus:ring-2 focus:ring-[#AE54C6]/20"
          />
        </div>
      ) : question.type === "MULTIPLE" ? (
        <div className="space-y-2.5" role="group" aria-label="Select all that apply">
          <p className="text-xs font-semibold text-[#645F80] mb-1">
            Select all correct options:
          </p>
          {question.options.map((opt) => {
            const checked = Array.isArray(value) && value.includes(opt.index);
            return (
              <label
                key={opt.index}
                className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors motion-reduce:transition-none ${
                  checked
                    ? "bg-[#FAF8FF] border-[#AE54C6] text-[#303654]"
                    : "bg-white border-[#E8E4F0] text-[#24292D] hover:border-[#AE54C6]/50"
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleMultiple(opt.index)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#AE54C6] focus:ring-[#AE54C6]"
                />
                <span className="text-sm font-medium leading-relaxed">{opt.text}</span>
              </label>
            );
          })}
        </div>
      ) : (
        <div className="space-y-2.5" role="radiogroup" aria-label="Answer options">
          {question.options.map((opt) => {
            const selected = value === opt.index;
            return (
              <label
                key={opt.index}
                className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors motion-reduce:transition-none ${
                  selected
                    ? "bg-[#FAF8FF] border-[#AE54C6] text-[#303654]"
                    : "bg-white border-[#E8E4F0] text-[#24292D] hover:border-[#AE54C6]/50"
                }`}
              >
                <input
                  type="radio"
                  name={`exam-q-${question.id}`}
                  checked={selected}
                  onChange={() => onChange(opt.index)}
                  className="mt-0.5 h-4 w-4 border-slate-300 text-[#AE54C6] focus:ring-[#AE54C6]"
                />
                <span className="text-sm font-medium leading-relaxed">{opt.text}</span>
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}
