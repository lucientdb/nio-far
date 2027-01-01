"use client";

import { useEffect, useState } from "react";
import { CalendarDays, List } from "lucide-react";
import CalendrierMois from "@/components/editorial/CalendrierMois";
import CarteEvenement from "@/components/editorial/CarteEvenement";
import PanneauFiltres from "@/components/editorial/PanneauFiltres";
import EmptyState from "@/components/EmptyState";
import ErrorDisplay from "@/components/ErrorDisplay";
import { AMENAGEMENTS, CATEGORIES_EVENEMENT } from "@/lib/editorial";
import { getEvenements, getVillesAgenda, type Evenement } from "@/services/evenements";

const PAR_PAGE = 20;
const SANS_FILTRE = { categorie: "", ville: "", accessibilite: "", format: "", gratuit: false };

const champ = "mt-1 w-full rounded-xl border-2 border-gray-300 bg-white px-3 py-2.5 font-semibold text-gray-900 focus:border-emerald-700";

export default function AgendaPage() {
  const [vue, setVue] = useState<"a_venir" | "passes" | "mois">("a_venir");
  const [mois, setMois] = useState(() => {
    const d = new Date();
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
  });
  const [filtres, setFiltres] = useState(SANS_FILTRE);
  const [villes, setVilles] = useState<string[]>([]);
  const [limite, setLimite] = useState(PAR_PAGE);
  const [essai, setEssai] = useState(0);
  const [resultat, setResultat] = useState<{ cle: string; total: number; items: Evenement[]; erreur: boolean } | null>(null);

  // Une seule clé décrit la demande en cours : tant que le résultat affiché n'a pas
  // cette clé, il est en train d'être remplacé.
  const cle = JSON.stringify([vue, vue === "mois" ? mois : null, filtres, limite, essai]);
  const chargement = resultat?.cle !== cle;

  useEffect(() => { getVillesAgenda().then(setVilles).catch(() => {}); }, []);

  useEffect(() => {
    let actif = true;
    getEvenements({
      ...(vue === "mois"
        ? {
            periode: "tous" as const,
            du: mois.toISOString(),
            au: new Date(Date.UTC(mois.getUTCFullYear(), mois.getUTCMonth() + 1, 1)).toISOString(),
            limit: 200,
          }
        : { periode: vue, limit: limite }),
      categorie: filtres.categorie || undefined,
      ville: filtres.ville || undefined,
      accessibilite: filtres.accessibilite || undefined,
      en_ligne: filtres.format ? filtres.format === "en_ligne" : undefined,
      gratuit: filtres.gratuit || undefined,
    })
      .then((r) => actif && setResultat({ cle, ...r, erreur: false }))
      .catch(() => actif && setResultat({ cle, total: 0, items: [], erreur: true }));
    return () => { actif = false; };
    // `cle` résume toutes les autres dépendances
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cle]);

  const filtrer = (f: Partial<typeof SANS_FILTRE>) => { setFiltres({ ...filtres, ...f }); setLimite(PAR_PAGE); };
  const nombreActifs = Object.values(filtres).filter(Boolean).length;
  const filtreActif = nombreActifs > 0;
  const total = resultat?.total ?? 0;

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="border-b-2 border-gray-100 bg-white">
        <div className="mx-auto max-w-6xl px-6 py-10">
          <h1 className="text-4xl font-black text-gray-900">Agenda</h1>
          <p className="mt-2 max-w-2xl text-lg text-gray-700">
            Formations, ateliers et rencontres. Chaque fiche indique les aménagements prévus sur place.
          </p>
          <div role="group" aria-label="Affichage de l'agenda" className="mt-6 flex flex-wrap gap-2">
            {([["a_venir", "À venir", List], ["mois", "Calendrier", CalendarDays], ["passes", "Passés", List]] as const).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                aria-pressed={vue === id}
                onClick={() => { setVue(id); setLimite(PAR_PAGE); }}
                className={`gap-2 rounded-xl border-2 px-4 py-2 font-bold transition-colors ${vue === id ? "border-emerald-700 bg-emerald-700 text-white" : "border-gray-300 bg-white text-gray-800 hover:border-emerald-700"}`}
              >
                <Icon size={18} aria-hidden="true" /> {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mx-auto grid max-w-6xl gap-8 px-6 py-8 lg:grid-cols-[16rem_1fr]">
        <PanneauFiltres nombreActifs={nombreActifs}><div className="grid content-start gap-4 sm:grid-cols-2 lg:grid-cols-1">
          <label className="text-sm font-bold text-gray-800">Catégorie
            <select className={champ} value={filtres.categorie} onChange={(e) => filtrer({ categorie: e.target.value })}>
              <option value="">Toutes</option>
              {Object.entries(CATEGORIES_EVENEMENT).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
          <label className="text-sm font-bold text-gray-800">Aménagement
            <select className={champ} value={filtres.accessibilite} onChange={(e) => filtrer({ accessibilite: e.target.value })}>
              <option value="">Tous</option>
              {Object.entries(AMENAGEMENTS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
          <label className="text-sm font-bold text-gray-800">Ville
            <select className={champ} value={filtres.ville} onChange={(e) => filtrer({ ville: e.target.value })}>
              <option value="">Toutes</option>
              {villes.map((v) => <option key={v}>{v}</option>)}
            </select>
          </label>
          <label className="text-sm font-bold text-gray-800">Format
            <select className={champ} value={filtres.format} onChange={(e) => filtrer({ format: e.target.value })}>
              <option value="">Tous</option>
              <option value="sur_place">Sur place seulement</option>
              <option value="en_ligne">Suivi possible en ligne</option>
            </select>
          </label>
          <label className="flex min-h-11 cursor-pointer items-center gap-3 font-bold text-gray-800">
            <input type="checkbox" className="h-5 w-5 accent-emerald-700" checked={filtres.gratuit} onChange={(e) => filtrer({ gratuit: e.target.checked })} />
            Gratuit seulement
          </label>
          {filtreActif && (
            <button type="button" onClick={() => filtrer(SANS_FILTRE)} className="justify-self-start font-bold text-emerald-800 underline">
              Effacer les filtres
            </button>
          )}
        </div></PanneauFiltres>

        <section aria-label="Événements" aria-busy={chargement} className="min-w-0 space-y-5">
          {vue === "mois" && <CalendrierMois mois={mois} evenements={resultat?.items ?? []} onChange={setMois} />}
          <p role="status" className="font-bold text-gray-700">
            {chargement ? "Chargement des événements…" : resultat.erreur ? "" : `${total} événement${total > 1 ? "s" : ""}`}
          </p>
          {!chargement && resultat.erreur && (
            <ErrorDisplay message="Impossible de charger l'agenda." onRetry={() => setEssai(essai + 1)} />
          )}
          {!chargement && !resultat.erreur && total === 0 && (
            <EmptyState
              icon={CalendarDays}
              title={vue === "mois" ? "Rien de prévu ce mois-ci" : vue === "passes" ? "Aucun événement passé" : "Aucun événement à venir"}
              message={filtreActif ? "Aucun événement ne correspond à ces filtres." : "Les prochains rendez-vous apparaîtront ici."}
              actionLabel={filtreActif ? "Effacer les filtres" : undefined}
              onAction={() => filtrer(SANS_FILTRE)}
            />
          )}
          {!resultat?.erreur && (
            <ul className={`space-y-4 ${chargement ? "opacity-60" : ""}`}>
              {resultat?.items.map((e) => <li key={e.id}><CarteEvenement evenement={e} niveau={vue === "mois" ? "h3" : "h2"} /></li>)}
            </ul>
          )}
          {vue !== "mois" && resultat && resultat.items.length < total && limite < 200 && (
            <button type="button" disabled={chargement} onClick={() => setLimite(limite + PAR_PAGE)} className="rounded-xl border-2 border-emerald-700 bg-white px-6 py-3 font-bold text-emerald-800 hover:bg-emerald-50">
              Voir plus d&apos;événements
            </button>
          )}
        </section>
      </div>
    </div>
  );
}
