import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Recherche | Nio Far",
  description: "Chercher dans tous les contenus de Nio Far.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
