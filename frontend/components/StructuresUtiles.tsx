"use client";

import { useState } from "react";
import { Building2, ExternalLink, HandHeart, Landmark, MapPin, Stethoscope, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { STRUCTURES, STRUCTURE_CATEGORIES, type StructureCategorie } from "@/lib/structures";

const ICONS: Record<StructureCategorie, LucideIcon> = {
  public: Landmark,
  centre: Stethoscope,
  federation: Users,
  ong: HandHeart,
};

const LABELS: Record<StructureCategorie, string> = {
  public: "Service public",
  centre: "Centre spécialisé",
  federation: "Fédération / association",
  ong: "ONG",
};

export default function StructuresUtiles() {
  const [filtre, setFiltre] = useState<StructureCategorie | "toutes">("toutes");
  const liste = STRUCTURES.filter((s) => filtre === "toutes" || s.categorie === filtre);

  return (
    <section id="structures" aria-labelledby="structures-titre" className="mt-12">
      <div className="flex items-start gap-3 mb-2">
        <div className="w-12 h-12 rounded-2xl bg-emerald-100 flex items-center justify-center flex-shrink-0">
          <Building2 size={22} className="text-emerald-700" />
        </div>
        <div>
          <h2 id="structures-titre" className="text-2xl font-black text-gray-900">
            Structures d&apos;aide et d&apos;orientation
          </h2>
          <p className="text-base font-semibold text-gray-500">
            Organismes publics, fédérations, associations et ONG à contacter pour une demande d&apos;aide,
            une information ou une orientation.
          </p>
        </div>
      </div>

      <div role="group" aria-label="Filtrer les structures" className="flex flex-wrap gap-2 my-5">
        {STRUCTURE_CATEGORIES.map((c) => (
          <button
            key={c.value}
            onClick={() => setFiltre(c.value)}
            aria-pressed={filtre === c.value}
            className={`px-4 py-2 rounded-xl text-sm font-bold border-2 transition-colors ${
              filtre === c.value
                ? "bg-gray-900 text-white border-gray-900"
                : "bg-white text-gray-700 border-gray-200 hover:border-gray-400"
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      <ul className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {liste.map((s) => {
          const Icon = ICONS[s.categorie];
          return (
            <li key={s.nom} className="bg-white border-2 border-gray-200 rounded-2xl p-5 flex flex-col gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center flex-shrink-0">
                  <Icon size={20} className="text-emerald-700" />
                </div>
                <div>
                  <p className="text-xs font-black uppercase tracking-wide text-emerald-700">{LABELS[s.categorie]}</p>
                  <h3 className="text-lg font-black text-gray-900 leading-snug">
                    {s.nom}
                    {s.sigle && <span className="text-gray-400 font-bold"> ({s.sigle})</span>}
                  </h3>
                </div>
              </div>
              <p className="text-base font-semibold text-gray-600">{s.description}</p>
              <ul className="flex flex-col gap-1">
                {s.pourQuoi.map((p) => (
                  <li key={p} className="text-sm font-semibold text-gray-700 flex gap-2">
                    <span aria-hidden="true" className="text-emerald-600">•</span>
                    {p}
                  </li>
                ))}
              </ul>
              <p className="text-sm font-semibold text-gray-500 flex gap-2 mt-auto pt-2 border-t border-gray-100">
                <MapPin size={16} className="text-emerald-600 flex-shrink-0 mt-0.5" />
                {s.ou}
              </p>
              {s.site && (
                <a
                  href={s.site}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm font-bold text-emerald-700 hover:underline inline-flex items-center gap-1 w-fit"
                >
                  Site officiel <ExternalLink size={14} />
                </a>
              )}
            </li>
          );
        })}
      </ul>

      <p className="text-sm font-semibold text-gray-400 mt-4">
        Informations publiques, à vérifier auprès de chaque structure avant de vous déplacer.
      </p>
    </section>
  );
}
