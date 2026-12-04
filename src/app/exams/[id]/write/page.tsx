"use client";

import React, { use } from "react";
import { ExamPlayer } from "@/components/exam/ExamPlayer";

export default function WriteExamPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return <ExamPlayer examId={id} />;
}
