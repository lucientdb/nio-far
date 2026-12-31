"use client";

import { useEffect, useState } from "react";
import { Newspaper } from "lucide-react";
import CarteArticle from "@/components/editorial/CarteArticle";
import EmptyState from "@/components/EmptyState";
import ErrorDisplay from "@/components/ErrorDisplay";
import { CATEGORIES_ARTICLE } from "@/lib/editorial";
import { getArticles, type ArticleApercu } from "@/services/articles";

const PAR_PAGE = 12;

export default function ArticlesPage() {
  const [categorie, setCategorie] = useState("");
  const [limite, setLimite] = useState(PAR_PAGE);
  const [essai, setEssai] = useState(0);
  const [resultat, setResultat] = useState<{ cle: string; total: number; items: ArticleApercu[]; erreur: boolean } | null>(null);
  const cle = JSON.stringify([categorie, limite, essai]);
  const chargement = resultat?.cle !== cle;

  useEffect(() => {
    let actif = true;
    getArticles({ categorie: categorie || undefined, limit: limite })
      .then((r) => actif && setResultat({ cle, ...r, erreur: false }))
      .catch(() => actif && setResultat({ cle, total: 0, items: [], erreur: true }));
    return () => { actif = false; };
  }, [cle, categorie, limite]);

  const total = resultat?.total ?? 0;

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="border-b-2 border-gray-100 bg-white">
        <div className="mx-auto max-w-6xl px-6 py-10">
          <h1 className="text-4xl font-black text-gray-900">Articles</h1>
          <p className="mt-2 max-w-2xl text-lg text-gray-700">Actualités, droits et conseils pratiques, écrits par nos partenaires et nos experts.</p>
          <div role="group" aria-label="Catégorie" className="mt-6 flex flex-wrap gap-2">
            {[["", "Tous"], ...Object.entries(CATEGORIES_ARTICLE)].map(([v, l]) => (
              <button
                key={v}
                type="button"
                aria-pressed={categorie === v}
                onClick={() => { setCategorie(v); setLimite(PAR_PAGE); }}
                className={`rounded-xl border-2 px-4 py-2 font-bold transition-colors ${categorie === v ? "border-emerald-700 bg-emerald-700 text-white" : "border-gray-300 bg-white text-gray-800 hover:border-emerald-700"}`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>
      </div>

      <section aria-label="Liste des articles" aria-busy={chargement} className="mx-auto max-w-6xl space-y-5 px-6 py-8">
        <p role="status" className="font-bold text-gray-700">
          {chargement ? "Chargement des articles…" : resultat.erreur ? "" : `${total} article${total > 1 ? "s" : ""}`}
        </p>
        {!chargement && resultat.erreur && <ErrorDisplay message="Impossible de charger les articles." onRetry={() => setEssai(essai + 1)} />}
        {!chargement && !resultat.erreur && total === 0 && (
          <EmptyState icon={Newspaper} title="Aucun article" message={categorie ? "Aucun article dans cette catégorie pour le moment." : "Les premiers articles apparaîtront ici."} />
        )}
        {!resultat?.erreur && (
          <ul className={`grid gap-5 sm:grid-cols-2 lg:grid-cols-3 ${chargement ? "opacity-60" : ""}`}>
            {resultat?.items.map((a) => <li key={a.id} className="grid"><CarteArticle article={a} niveau="h2" /></li>)}
          </ul>
        )}
        {resultat && resultat.items.length < total && limite < 96 && (
          <button type="button" disabled={chargement} onClick={() => setLimite(limite + PAR_PAGE)} className="rounded-xl border-2 border-emerald-700 bg-white px-6 py-3 font-bold text-emerald-800 hover:bg-emerald-50">
            Voir plus d&apos;articles
          </button>
        )}
      </section>
    </div>
  );
}
