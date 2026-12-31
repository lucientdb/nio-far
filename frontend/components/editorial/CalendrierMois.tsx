"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cleJour, formatDate } from "@/lib/editorial";
import type { Evenement } from "@/services/evenements";

const JOURS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];

/** `mois` : premier jour du mois, à minuit UTC (donc à Dakar). */
export default function CalendrierMois({ mois, evenements, onChange }: {
  mois: Date;
  evenements: Evenement[];
  onChange: (mois: Date) => void;
}) {
  const annee = mois.getUTCFullYear();
  const m = mois.getUTCMonth();
  const decalage = (mois.getUTCDay() + 6) % 7;
  const nbJours = new Date(Date.UTC(annee, m + 1, 0)).getUTCDate();
  const semaines = Array.from({ length: Math.ceil((decalage + nbJours) / 7) }, (_, s) =>
    Array.from({ length: 7 }, (_, j) => {
      const jour = s * 7 + j - decalage + 1;
      return jour >= 1 && jour <= nbJours ? jour : null;
    }),
  );
  const aujourdhui = cleJour(new Date());
  const nomMois = formatDate(mois.toISOString(), { month: "long", year: "numeric" });

  const duJour = (jour: number) => {
    const cle = cleJour(new Date(Date.UTC(annee, m, jour)));
    return { cle, liste: evenements.filter((e) => cleJour(e.debut) <= cle && cle <= cleJour(e.fin)) };
  };

  const boutonMois = "rounded-xl border-2 border-gray-300 bg-white text-gray-800 hover:border-emerald-700";
  return (
    <div className="rounded-2xl border-2 border-gray-200 bg-white p-3 sm:p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <button type="button" className={boutonMois} aria-label="Mois précédent" onClick={() => onChange(new Date(Date.UTC(annee, m - 1, 1)))}>
          <ChevronLeft size={22} aria-hidden="true" />
        </button>
        <h2 className="text-xl font-black text-gray-900 first-letter:uppercase" aria-live="polite">{nomMois}</h2>
        <button type="button" className={boutonMois} aria-label="Mois suivant" onClick={() => onChange(new Date(Date.UTC(annee, m + 1, 1)))}>
          <ChevronRight size={22} aria-hidden="true" />
        </button>
      </div>
      <table className="w-full table-fixed border-collapse">
        <caption className="sr-only">Événements de {nomMois}</caption>
        <thead>
          <tr>
            {JOURS.map((j) => (
              <th key={j} scope="col" className="pb-2 text-sm font-bold text-gray-700">
                <abbr title={j} className="no-underline">{j.slice(0, 3)}</abbr>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {semaines.map((semaine, s) => (
            <tr key={s}>
              {semaine.map((jour, j) => {
                if (!jour) return <td key={j} className="border border-gray-200 bg-gray-50" />;
                const { cle, liste } = duJour(jour);
                return (
                  <td key={j} className="h-14 border border-gray-200 p-1 align-top sm:h-28" aria-current={cle === aujourdhui ? "date" : undefined}>
                    <span className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-sm font-bold ${cle === aujourdhui ? "bg-emerald-700 text-white" : "text-gray-800"}`}>
                      {jour}
                    </span>
                    {/* Petit écran : un repère suffit, la liste complète est sous le calendrier */}
                    {liste.length > 0 && (
                      <span className="mx-auto mt-0.5 block h-2 w-2 rounded-full bg-emerald-700 sm:hidden">
                        <span className="sr-only">{liste.length} événement{liste.length > 1 ? "s" : ""}</span>
                      </span>
                    )}
                    <ul className="hidden space-y-1 sm:block">
                      {liste.slice(0, 2).map((e) => (
                        <li key={e.id}>
                          <Link href={`/agenda/${e.id}`} title={e.titre} className="!block !min-h-0 truncate rounded bg-emerald-100 px-1.5 py-1 text-xs font-bold text-emerald-900 hover:bg-emerald-200">
                            {e.titre}
                          </Link>
                        </li>
                      ))}
                      {liste.length > 2 && <li className="px-1.5 text-xs font-bold text-gray-700">+ {liste.length - 2} autre{liste.length > 3 ? "s" : ""}</li>}
                    </ul>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
