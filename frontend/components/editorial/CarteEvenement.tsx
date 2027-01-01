import Link from "next/link";
import { Accessibility, Clock, MapPin, Video } from "lucide-react";
import { CATEGORIES_EVENEMENT, cleJour, formatDate, formatHeure } from "@/lib/editorial";
import { phraseLieu } from "@/lib/voix/phrases";
import type { Evenement } from "@/services/evenements";

export default function CarteEvenement({ evenement: e, niveau: Titre = "h3" }: { evenement: Evenement; niveau?: "h2" | "h3" }) {
  const plusieursJours = cleJour(e.debut) !== cleJour(e.fin);
  const jour = (iso: string) => formatDate(iso, { weekday: "long", day: "numeric", month: "long" });
  const quand = plusieursJours
    ? `L'événement se déroule du ${jour(e.debut)} au ${jour(e.fin)}.`
    : `L'événement a lieu le ${jour(e.debut)}, à ${formatHeure(e.debut)}.`;
  const ou = [
    e.ville && phraseLieu({ nom: "Il" }, e.ville).replace("est situé", "se tient"),
    e.en_ligne && (e.ville ? "Il peut aussi être suivi en ligne." : "Il se suit en ligne."),
  ].filter(Boolean).join(" ");
  return (
    <article data-voix-carte className="relative flex gap-5 rounded-2xl border-2 border-gray-200 bg-white p-5 transition-colors focus-within:border-emerald-700 hover:border-emerald-700">
      <p className="flex w-16 flex-shrink-0 flex-col items-center self-start rounded-xl bg-emerald-50 py-2 text-emerald-900" aria-hidden="true">
        <span className="text-2xl font-black leading-tight">{formatDate(e.debut, { day: "numeric" })}</span>
        <span className="text-sm font-bold">{formatDate(e.debut, { month: "short" })}</span>
      </p>
      <div className="min-w-0 flex-1">
        <p data-voix={`${CATEGORIES_EVENEMENT[e.categorie] ?? e.categorie}${e.gratuit ? ", participation gratuite" : ""}.`} className="text-sm font-bold text-emerald-800">
          {CATEGORIES_EVENEMENT[e.categorie] ?? e.categorie}{e.gratuit && ", gratuit"}
        </p>
        <Titre className="mt-0.5 text-lg font-black leading-snug text-gray-900">
          <Link href={`/agenda/${e.id}`} className="!inline after:absolute after:inset-0 after:rounded-2xl">{e.titre}</Link>
        </Titre>
        <ul className="mt-3 space-y-1.5 text-sm font-semibold text-gray-700">
          <li data-voix={quand} className="flex items-center gap-2">
            <Clock size={16} className="flex-shrink-0 text-emerald-700" aria-hidden="true" />
            <span>
              {formatDate(e.debut, { weekday: "long", day: "numeric", month: "long" })}
              {plusieursJours
                ? ` au ${formatDate(e.fin, { weekday: "long", day: "numeric", month: "long" })}`
                : `, ${formatHeure(e.debut)}`}
            </span>
          </li>
          <li data-voix={ou} className="flex items-center gap-2">
            {e.en_ligne && !e.ville
              ? <Video size={16} className="flex-shrink-0 text-emerald-700" aria-hidden="true" />
              : <MapPin size={16} className="flex-shrink-0 text-emerald-700" aria-hidden="true" />}
            <span>{[e.ville, e.en_ligne && "en ligne"].filter(Boolean).join(" et ").replace(/^en ligne/, "En ligne")}</span>
          </li>
          {e.accessibilite.length > 0 && (
            <li data-voix={`Pour l'accessibilité, ${e.accessibilite.length > 1 ? `${e.accessibilite.length} aménagements sont prévus` : "un aménagement est prévu"}.`} className="flex items-center gap-2">
              <Accessibility size={16} className="flex-shrink-0 text-emerald-700" aria-hidden="true" />
              <span>{e.accessibilite.length} aménagement{e.accessibilite.length > 1 ? "s" : ""} prévu{e.accessibilite.length > 1 ? "s" : ""}</span>
            </li>
          )}
        </ul>
      </div>
    </article>
  );
}
