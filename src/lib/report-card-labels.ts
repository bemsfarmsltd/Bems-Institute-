import type { ReportComponent } from "@/types/lms";

type Item = ReportComponent["items"][number];

/** How one line of a report card part reads, e.g. "Missed (0%)" or "Present". */
export function reportItemResult(it: Item): string {
  switch (it.status) {
    case "present":
      return "Present";
    case "absent":
      return "Absent";
    case "missed":
      return "Missed (0%)";
    case "voided":
      return "Voided (0%)";
    case "not_submitted":
      return "Not handed in (0%)";
    case "not_graded":
      return "Not graded yet";
    default:
      return it.score !== null ? `${it.score}%` : "Not counted";
  }
}
