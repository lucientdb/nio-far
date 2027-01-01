"use client";

import { useState } from "react";
import { Building2, ExternalLink, HandHeart, Landmark, MapPin, Stethoscope, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { STRUCTURES, STRUCTURE_CATEGORIES, type Structure, type StructureCategorie } from "@/lib/structures";
import { phraseLieu, type Sujet } from "@/lib/voix/phrases";

const ICONS: Record<StructureCategorie, LucideIcon> = {
  public: Landmark,
  centre: Stethoscope,
  federation: Users,
  ong: HandHeart,
};

const LABELS: Record<StructureCategorie, string> = {
  public: "Service public",
  centre: "Centre spécialisé",
  federation: "Association",
  ong: "ONG",
};

const SUJETS: Record<StructureCategorie, Sujet> = {
  public: { nom: "Ce service" },
  centre: { nom: "Le centre" },
  federation: { nom: "L'association", feminin: true },
  ong: { nom: "L'organisation", feminin: true },
};

/** Ce que dit le lecteur d'écran : « Centre Talibou Dabo est un centre spécialisé. » */
function direTitre(s: Structure) {
  const nom = s.sigle ? `${s.nom}, ou ${s.sigle},` : s.nom;
  if (/^(Centre|Institut)\b/.test(s.nom)) return `${nom} est un centre spécialisé.`;
  const plusieurs = /^(Centres|Services)\b/.test(s.nom);
  return `${nom.replace(/,$/, "")}. ${plusieurs ? LABELS[s.categorie].replace(/ /, "s ") + "s" : LABELS[s.categorie]}.`;
}

function direLieu(s: Structure) {
  if (s.ouParle) return s.ouParle;
  if (/^(Centres|Services)\b/.test(s.nom)) return phraseLieu({ nom: s.nom.startsWith("Centres") ? "Ces centres" : "Ces services", pluriel: true }, s.ou);
  return phraseLieu(SUJETS[s.categorie], s.ou);
}

const normaliser = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** `dejaAffichees` : structures déjà présentes dans l'annuaire de la page, à ne pas répéter ici. */
export default function StructuresUtiles({ dejaAffichees = [] }: { dejaAffichees?: { nom: string }[] }) {
  const [filtre, setFiltre] = useState<StructureCategorie | "toutes">("toutes");
  const connues = new Set(dejaAffichees.map((s) => normaliser(s.nom)));
  const structures = STRUCTURES.filter((s) => !connues.has(normaliser(s.nom)));
  const liste = structures.filter((s) => filtre === "toutes" || s.categorie === filtre);

  return (
    <section id="structures" aria-labelledby="structures-titre" className="mt-12 first:mt-0">
      <div className="flex items-start gap-3 mb-2">
        <div className="w-12 h-12 rounded-2xl bg-emerald-100 flex items-center justify-center flex-shrink-0">
          <Building2 size={22} className="text-emerald-700" />
        </div>
        <div>
          <h2 id="structures-titre" className="text-2xl font-black text-gray-900">
            Structures d&apos;aide et d&apos;orientation
          </h2>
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
            <li key={s.nom} className="bg-white border-2 border-gray-200 rounded-2xl p-5 flex flex-col gap-2">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center flex-shrink-0">
                  <Icon size={20} className="text-emerald-700" />
                </div>
                <div>
                  <p data-voix="" className="text-xs font-black uppercase tracking-wide text-emerald-700">{LABELS[s.categorie]}</p>
                  <h3 data-voix={direTitre(s)} className="text-lg font-black text-gray-900 leading-snug">
                    {s.nom}
                    {s.sigle && <span className="text-gray-400 font-bold"> ({s.sigle})</span>}
                  </h3>
                </div>
              </div>
              <p className="text-base font-semibold text-gray-600">{s.description}</p>
              <p data-voix={direLieu(s)} className="text-sm font-semibold text-gray-500 flex gap-2">
                <MapPin size={16} className="text-emerald-600 flex-shrink-0 mt-0.5" aria-hidden="true" />
                {s.ou}
              </p>
              <a
                href={s.lien}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-auto text-sm font-bold text-emerald-700 hover:underline inline-flex items-center gap-1 w-fit"
              >
                {s.officiel ? "Site officiel" : "En savoir plus"}
                <span className="sr-only"> {s.officiel ? "de" : "sur"} {s.sigle ?? s.nom} (nouvel onglet)</span>
                <ExternalLink size={14} aria-hidden="true" />
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
