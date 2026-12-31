import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Articles | Nio Far",
  description: "Actualités, dossiers et conseils sur le handicap et l’inclusion au Sénégal.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
