import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Leaderboard",
  description: "See top-performing learners across BEMS FutureSkills courses."
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
