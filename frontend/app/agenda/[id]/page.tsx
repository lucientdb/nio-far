"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Accessibility, ArrowLeft, CalendarPlus, Clock, ExternalLink, MapPin, Users, Video, Wallet } from "lucide-react";
import BoutonPartager from "@/components/editorial/BoutonPartager";
import TexteRiche from "@/components/editorial/TexteRiche";
import EmptyState from "@/components/EmptyState";
import LoadingSpinner from "@/components/LoadingSpinner";
import { AMENAGEMENTS, CATEGORIES_EVENEMENT, STATUTS, formatPeriode } from "@/lib/editorial";
import { getApiBaseUrl } from "@/lib/config";
import { getEvenement, type Evenement } from "@/services/evenements";
import { enMinuscule, phraseLieu } from "@/lib/voix/phrases";

export default function EvenementPage() {
  const id = Number(useParams().id);
  const [e, setE] = useState<Evenement | null | undefined>(undefined);
  const [maintenant] = useState(() => Date.now());

  useEffect(() => { getEvenement(id).then(setE).catch(() => setE(null)); }, [id]);

  if (e === undefined) return <LoadingSpinner message="Chargement de l'événement…" />;
  if (e === null) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-16">
        <EmptyState title="Événement introuvable" message="Il a peut-être été retiré de l'agenda." actionLabel="Voir l'agenda" actionHref="/agenda" />
      </div>
    );
  }

  const passe = new Date(e.fin).getTime() < maintenant;
  const infos = [
    { icon: Clock, label: "Date et heure", valeur: formatPeriode(e.debut, e.fin), voix: `L'événement a lieu ${/^Du /.test(formatPeriode(e.debut, e.fin)) ? enMinuscule(formatPeriode(e.debut, e.fin)) : `le ${formatPeriode(e.debut, e.fin)}`}.` },
    ...(e.ville || e.lieu ? [{ icon: MapPin, label: "Lieu", valeur: [e.lieu, e.ville].filter(Boolean).join(", "), voix: e.lieu ? `Lieu : ${[e.lieu, e.ville].filter(Boolean).join(", à ")}.` : phraseLieu({ nom: "Il" }, e.ville ?? "").replace("est situé", "se tient") }] : []),
    ...(e.en_ligne ? [{ icon: Video, label: "En ligne", valeur: e.ville ? "Peut aussi être suivi à distance" : "Uniquement à distance", voix: e.ville ? "Il peut aussi être suivi à distance." : "Il se suit uniquement à distance." }] : []),
    { icon: Users, label: "Organisé par", valeur: e.organisateur, voix: `Il est organisé par ${e.organisateur}.` },
    { icon: Wallet, label: "Participation", valeur: e.gratuit ? "Gratuite" : "Payante", voix: `La participation est ${e.gratuit ? "gratuite" : "payante"}.` },
  ];

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="mx-auto max-w-3xl px-6">
        <Link href="/agenda" className="mb-4 gap-2 font-bold text-emerald-800 hover:underline">
          <ArrowLeft size={18} aria-hidden="true" /> Agenda
        </Link>
        <article className="rounded-2xl border-2 border-gray-200 bg-white p-6 sm:p-10">
          {e.statut !== "publie" && (
            <p className={`mb-4 inline-block rounded-lg px-3 py-1.5 text-sm font-bold ${STATUTS[e.statut].classe}`}>{STATUTS[e.statut].label}</p>
          )}
          <p className="font-bold text-emerald-800">{CATEGORIES_EVENEMENT[e.categorie] ?? e.categorie}</p>
          <h1 className="mt-1 text-3xl font-black leading-tight text-gray-900 sm:text-4xl">{e.titre}</h1>
          {passe && <p className="mt-4 rounded-xl bg-gray-100 px-4 py-3 font-bold text-gray-800">Cet événement est terminé.</p>}

          <dl className="my-8 grid gap-5 border-y-2 border-gray-100 py-6 sm:grid-cols-2">
            {infos.map(({ icon: Icon, label, valeur, voix }) => (
              <div key={label} data-voix={voix} className="flex gap-3">
                <Icon size={22} className="mt-0.5 flex-shrink-0 text-emerald-700" aria-hidden="true" />
                <div>
                  <dt className="text-sm font-bold text-gray-600">{label}</dt>
                  <dd className="font-semibold text-gray-900 first-letter:uppercase">{valeur}</dd>
                </div>
              </div>
            ))}
          </dl>

          <TexteRiche texte={e.description} />

          <section className="mt-8 rounded-xl bg-emerald-50 p-5">
            <h2 className="flex items-center gap-2 text-lg font-black text-emerald-950">
              <Accessibility size={20} aria-hidden="true" /> Accessibilité
            </h2>
            {e.accessibilite.length > 0 ? (
              <ul className="mt-2 list-disc space-y-1 pl-6 font-semibold text-emerald-950">
                {e.accessibilite.map((a) => <li key={a}>{AMENAGEMENTS[a] ?? a}</li>)}
              </ul>
            ) : (
              <p className="mt-2 text-emerald-950">L&apos;organisateur n&apos;a pas précisé d&apos;aménagement. Contactez-le avant de vous déplacer.</p>
            )}
          </section>

          <div className="mt-8 flex flex-wrap gap-3">
            {e.lien && !passe && (
              <a href={e.lien} target="_blank" rel="noopener noreferrer" className="gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 font-bold text-white hover:bg-emerald-800">
                <ExternalLink size={18} aria-hidden="true" /> S&apos;inscrire ou en savoir plus<span className="sr-only"> (nouvel onglet)</span>
              </a>
            )}
            {e.statut === "publie" && !passe && (
              <a href={`${getApiBaseUrl()}/api/evenements/${e.id}/calendrier.ics`} className="gap-2 rounded-xl border-2 border-gray-300 bg-white px-5 py-2.5 font-bold text-gray-800 hover:border-emerald-700 hover:text-emerald-800">
                <CalendarPlus size={18} aria-hidden="true" /> Ajouter à mon calendrier
              </a>
            )}
            <BoutonPartager titre={e.titre} />
          </div>
        </article>
      </div>
    </div>
  );
}
