"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  BookOpen, Briefcase, CalendarDays, GraduationCap, Heart, MapPin, MessageCircle, Mic, Newspaper, Search, ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import PanneauFiltres from "@/components/editorial/PanneauFiltres";
import EmptyState from "@/components/EmptyState";
import ErrorDisplay from "@/components/ErrorDisplay";
import LoadingSpinner from "@/components/LoadingSpinner";
import { CATEGORIES_ARTICLE, formatDate } from "@/lib/editorial";
import { lienResultat, rechercher, type ReponseRecherche, type Resultat, type TypeContenu } from "@/services/recherche";

const PAR_PAGE = 20;

const TYPES: Record<TypeContenu, { un: string; plusieurs: string; icon: LucideIcon }> = {
  article: { un: "Article", plusieurs: "Articles", icon: Newspaper },
  evenement: { un: "Événement", plusieurs: "Agenda", icon: CalendarDays },
  emploi: { un: "Offre d'emploi", plusieurs: "Offres d'emploi", icon: Briefcase },
  guide: { un: "Guide", plusieurs: "Guides", icon: BookOpen },
  service: { un: "Service", plusieurs: "Services", icon: ShieldCheck },
  expert: { un: "Expert", plusieurs: "Experts", icon: GraduationCap },
  podcast: { un: "Podcast", plusieurs: "Podcasts", icon: Mic },
  discussion: { un: "Discussion", plusieurs: "Discussions du forum", icon: MessageCircle },
  temoignage: { un: "Témoignage", plusieurs: "Témoignages", icon: Heart },
};

const champ = "mt-1 w-full rounded-xl border-2 border-gray-300 bg-white px-3 py-2.5 font-semibold text-gray-900 focus:border-emerald-700";

/** Sans accents ni majuscules, caractère par caractère, pour garder les positions du texte d'origine. */
const simplifier = (t: string) =>
  Array.from(t, (c) => { const s = c.normalize("NFD")[0].toLowerCase(); return s.length === c.length ? s : c; }).join("");

function Surligner({ texte, mots }: { texte: string; mots: string[] }) {
  const simple = simplifier(texte);
  const marques = new Array<boolean>(texte.length).fill(false);
  for (const mot of mots) {
    for (let i = simple.indexOf(mot); mot && i !== -1; i = simple.indexOf(mot, i + mot.length)) marques.fill(true, i, i + mot.length);
  }
  const morceaux: { texte: string; marque: boolean }[] = [];
  for (let i = 0; i < texte.length; i++) {
    const dernier = morceaux.at(-1);
    if (dernier && dernier.marque === marques[i]) dernier.texte += texte[i];
    else morceaux.push({ texte: texte[i], marque: marques[i] });
  }
  return morceaux.map((m, i) => (m.marque ? <mark key={i} className="rounded-sm bg-amber-200 text-inherit">{m.texte}</mark> : m.texte));
}

function CarteResultat({ r, mots }: { r: Resultat; mots: string[] }) {
  const { un, icon: Icon } = TYPES[r.type];
  const sousTitre = r.type === "article" ? CATEGORIES_ARTICLE[r.sous_titre ?? ""] : r.type === "guide" ? null : r.sous_titre;
  // La date n'aide que là où l'âge du contenu compte
  const date = r.date && !["service", "expert", "guide"].includes(r.type) ? formatDate(r.date) : null;
  return (
    <article data-voix-carte className="relative flex gap-4 rounded-2xl border-2 border-gray-200 bg-white p-5 transition-colors focus-within:border-emerald-700 hover:border-emerald-700">
      <Icon size={24} className="mt-1 flex-shrink-0 text-emerald-700" aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-sm font-bold text-emerald-800">{un}{sousTitre ? `, ${sousTitre}` : ""}</p>
        <h2 className="text-lg font-black leading-snug text-gray-900">
          <Link href={lienResultat(r)} className="!inline after:absolute after:inset-0 after:rounded-2xl"><Surligner texte={r.titre} mots={mots} /></Link>
        </h2>
        {r.extrait && <p className="mt-1 line-clamp-3 break-words text-gray-700"><Surligner texte={r.extrait} mots={mots} /></p>}
        {(r.ville || date) && (
          <p data-voix={[r.ville && `Lieu : ${r.ville}.`, date && `Date : ${date}.`].filter(Boolean).join(" ")} className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-semibold text-gray-600">
            {r.ville && <span className="inline-flex items-center gap-1"><MapPin size={14} aria-hidden="true" /> {r.ville}</span>}
            {date && <span>{date}</span>}
          </p>
        )}
      </div>
    </article>
  );
}

function Recherche() {
  const url = useSearchParams();
  // L'adresse est la seule source des critères : un résultat se partage et le bouton « retour » marche.
  const q = url.get("q") ?? "";
  const ville = url.get("ville") ?? "";
  const periode = url.get("periode") ?? "";
  const tri = url.get("tri") ?? "";
  const types = url.getAll("type").filter((t): t is TypeContenu => t in TYPES);
  const page = Math.min(50, Math.max(1, Number(url.get("page")) || 1));

  const [essai, setEssai] = useState(0);
  const [reponse, setReponse] = useState<{ cle: string; data: ReponseRecherche | null } | null>(null);
  const possible = q.trim().length >= 2 || ville.trim().length > 0;
  const cle = `${url.toString()}#${essai}`;
  const chargement = possible && reponse?.cle !== cle;
  const data = reponse?.data;

  useEffect(() => {
    if (!possible) return;
    const annulation = new AbortController();
    rechercher({ q, types, ville, periode, tri, skip: (page - 1) * PAR_PAGE, limit: PAR_PAGE }, annulation.signal)
      .then((d) => setReponse({ cle, data: d }))
      .catch(() => { if (!annulation.signal.aborted) setReponse({ cle, data: null }); });
    return () => annulation.abort();
    // `cle` résume tous les critères
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cle]);

  const aller = (changements: Record<string, string | string[]>) => {
    const p = new URLSearchParams(url.toString());
    p.delete("page");
    for (const [nom, valeur] of Object.entries(changements)) {
      p.delete(nom);
      [valeur].flat().filter(Boolean).forEach((v) => p.append(nom, v));
    }
    // pushState met useSearchParams à jour tout de suite, sans repasser par le serveur
    window.history.pushState(null, "", `/recherche?${p}`);
    if ("page" in changements) window.scrollTo({ top: 0 });
  };

  const envoyer = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    aller({ q: String(f.get("q")).trim(), ville: String(f.get("ville")).trim() });
  };

  const mots = simplifier(q).split(/\s+/).filter(Boolean);
  const total = data?.total ?? 0;
  const pages = Math.min(50, Math.ceil(total / PAR_PAGE));
  const nombreActifs = types.length + Number(Boolean(ville)) + Number(Boolean(periode));
  const filtreActif = nombreActifs > 0;

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="border-b-2 border-gray-100 bg-white">
        <div className="mx-auto max-w-6xl px-6 py-10">
          <h1 className="text-4xl font-black text-gray-900">Recherche</h1>
          {/* key : les champs reprennent les valeurs de l'adresse après un « retour » */}
          <form key={`${q}|${ville}`} role="search" onSubmit={envoyer} className="mt-6 grid gap-4 sm:grid-cols-[1fr_14rem_auto] sm:items-end">
            <label className="text-sm font-bold text-gray-800">Mots recherchés
              <input name="q" type="search" defaultValue={q} maxLength={100} autoComplete="off" className={champ} />
            </label>
            <label className="text-sm font-bold text-gray-800">Ville (facultatif)
              <input name="ville" defaultValue={ville} maxLength={100} className={champ} />
            </label>
            <button type="submit" className="gap-2 rounded-xl bg-emerald-700 px-6 py-3 font-bold text-white hover:bg-emerald-800">
              <Search size={18} aria-hidden="true" /> Rechercher
            </button>
          </form>
        </div>
      </div>

      {!possible ? (
        <p className="mx-auto max-w-6xl px-6 py-10 text-lg text-gray-700">
          Écrivez au moins deux lettres. La recherche porte sur les articles, l&apos;agenda, les offres d&apos;emploi, les guides, les services, les experts, les podcasts, le forum et les témoignages.
        </p>
      ) : (
        <div className="mx-auto grid max-w-6xl gap-8 px-6 py-8 lg:grid-cols-[17rem_1fr]">
          <PanneauFiltres nombreActifs={nombreActifs}><div className="space-y-6">
            <fieldset>
              <legend className="mb-1 font-black text-gray-900">Type de contenu</legend>
              <div className="grid sm:grid-cols-2 lg:grid-cols-1">
                {(Object.keys(TYPES) as TypeContenu[]).map((t) => (
                  <label key={t} className="flex min-h-11 cursor-pointer items-center gap-3 font-semibold text-gray-800">
                    <input
                      type="checkbox"
                      className="h-5 w-5 accent-emerald-700"
                      checked={types.includes(t)}
                      onChange={() => aller({ type: types.includes(t) ? types.filter((x) => x !== t) : [...types, t] })}
                    />
                    {TYPES[t].plusieurs} ({data?.par_type[t] ?? 0})
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
              <label className="font-black text-gray-900">Publié
                <select className={champ} value={periode} onChange={(e) => aller({ periode: e.target.value })}>
                  <option value="">N&apos;importe quand</option>
                  <option value="semaine">Ces 7 derniers jours</option>
                  <option value="mois">Ces 30 derniers jours</option>
                  <option value="annee">Cette dernière année</option>
                </select>
              </label>
              <label className="font-black text-gray-900">Trier par
                <select className={champ} value={tri} onChange={(e) => aller({ tri: e.target.value })}>
                  <option value="">Pertinence</option>
                  <option value="recent">Plus récents</option>
                </select>
              </label>
            </div>
            {filtreActif && (
              <button type="button" onClick={() => aller({ type: [], ville: "", periode: "" })} className="font-bold text-emerald-800 underline">
                Effacer les filtres
              </button>
            )}
          </div></PanneauFiltres>

          <section aria-label="Résultats" aria-busy={chargement} className="min-w-0 space-y-4">
            <p role="status" className="font-bold text-gray-700">
              {chargement ? "Recherche en cours…" : data ? `${total} résultat${total > 1 ? "s" : ""}${q ? ` pour « ${q} »` : ""}` : ""}
            </p>
            {!chargement && !data && <ErrorDisplay message="La recherche n'a pas abouti." onRetry={() => setEssai(essai + 1)} />}
            {!chargement && data && total === 0 && (
              <EmptyState
                icon={Search}
                title="Aucun résultat"
                message={filtreActif ? "Essayez sans les filtres, ou avec moins de mots." : "Vérifiez l'orthographe ou essayez avec moins de mots."}
                actionLabel={filtreActif && q ? "Effacer les filtres" : undefined}
                onAction={() => aller({ type: [], ville: "", periode: "" })}
              />
            )}
            {data && (
              <ul className={`space-y-4 ${chargement ? "opacity-60" : ""}`}>
                {data.items.map((r) => <li key={`${r.type}-${r.id}`}><CarteResultat r={r} mots={mots} /></li>)}
              </ul>
            )}
            {pages > 1 && (
              <nav aria-label="Pages de résultats" className="flex flex-wrap items-center gap-4 pt-4">
                <button type="button" disabled={page <= 1} onClick={() => aller({ page: String(page - 1) })} className="rounded-xl border-2 border-gray-300 bg-white px-4 font-bold text-gray-800 enabled:hover:border-emerald-700 disabled:opacity-40">Précédent</button>
                <span className="font-bold text-gray-700">Page {page} sur {pages}</span>
                <button type="button" disabled={page >= pages} onClick={() => aller({ page: String(page + 1) })} className="rounded-xl border-2 border-gray-300 bg-white px-4 font-bold text-gray-800 enabled:hover:border-emerald-700 disabled:opacity-40">Suivant</button>
              </nav>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

export default function RecherchePage() {
  return <Suspense fallback={<LoadingSpinner message="Chargement de la recherche…" />}><Recherche /></Suspense>;
}
