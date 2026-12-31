import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Agenda | Nio Far",
  description: "Formations, ateliers, conférences et rencontres accessibles au Sénégal.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
