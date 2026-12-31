"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { ChevronDown, type LucideIcon } from "lucide-react";
import { useClickOutside } from "@/hooks/useClickOutside";

type Lien = { href: string; label: string; icon: LucideIcon };

/** Sous-menu de la barre de navigation (ordinateur). S'ouvre au clic ou au clavier, se ferme avec Échap. */
export default function MenuDecouvrir({ liens, isActive }: { liens: Lien[]; isActive: (href: string) => boolean }) {
  const [ouvert, setOuvert] = useState(false);
  const fermer = useCallback(() => setOuvert(false), []);
  const ref = useClickOutside<HTMLDivElement>(fermer);
  const actif = liens.some((l) => isActive(l.href));

  return (
    <div
      ref={ref}
      className="relative"
      onKeyDown={(e) => {
        if (e.key === "Escape" && ouvert) {
          fermer();
          ref.current?.querySelector("button")?.focus();
        }
      }}
      onBlur={(e) => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) fermer(); }}
    >
      <button
        type="button"
        aria-expanded={ouvert}
        onClick={() => setOuvert(!ouvert)}
        className={`gap-1.5 rounded-lg px-3 py-2.5 text-base font-semibold transition-all ${actif ? "bg-emerald-100 text-emerald-900 ring-2 ring-emerald-600" : "text-gray-800 hover:bg-emerald-100 hover:text-emerald-900"}`}
      >
        Découvrir
        <ChevronDown size={16} aria-hidden="true" className={`transition-transform ${ouvert ? "rotate-180" : ""}`} />
      </button>
      {ouvert && (
        <ul className="absolute left-0 top-full z-50 mt-2 w-56 rounded-xl border-2 border-gray-200 bg-white py-2 shadow-xl">
          {liens.map(({ href, label, icon: Icon }) => (
            <li key={href}>
              <Link
                href={href}
                onClick={fermer}
                aria-current={isActive(href) ? "page" : undefined}
                className={`w-full !justify-start gap-3 px-4 py-2 font-semibold ${isActive(href) ? "bg-emerald-100 text-emerald-900" : "text-gray-800 hover:bg-emerald-50"}`}
              >
                <Icon size={18} aria-hidden="true" className="text-emerald-700" /> {label}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
