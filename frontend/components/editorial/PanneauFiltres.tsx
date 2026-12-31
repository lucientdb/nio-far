"use client";

import { useState, type ReactNode } from "react";
import { SlidersHorizontal } from "lucide-react";

/** Filtres toujours visibles sur grand écran ; repliés sur mobile pour laisser voir les résultats. */
export default function PanneauFiltres({ nombreActifs, children }: { nombreActifs: number; children: ReactNode }) {
  const [ouvert, setOuvert] = useState(false);
  return (
    <section aria-label="Filtres">
      <button
        type="button"
        aria-expanded={ouvert}
        onClick={() => setOuvert(!ouvert)}
        className="gap-2 rounded-xl border-2 border-gray-300 bg-white px-4 py-2 font-bold text-gray-800 lg:!hidden"
      >
        <SlidersHorizontal size={18} aria-hidden="true" />
        {ouvert ? "Masquer les filtres" : "Filtrer"}{nombreActifs > 0 && ` (${nombreActifs})`}
      </button>
      <div className={`mt-4 lg:mt-0 lg:block ${ouvert ? "" : "hidden"}`}>{children}</div>
    </section>
  );
}
