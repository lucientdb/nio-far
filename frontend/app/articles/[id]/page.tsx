"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import BoutonPartager from "@/components/editorial/BoutonPartager";
import CarteArticle from "@/components/editorial/CarteArticle";
import TexteRiche from "@/components/editorial/TexteRiche";
import EmptyState from "@/components/EmptyState";
import LoadingSpinner from "@/components/LoadingSpinner";
import { CATEGORIES_ARTICLE, STATUTS, dureeLecture, formatDate } from "@/lib/editorial";
import { getArticle, getArticles, type Article, type ArticleApercu } from "@/services/articles";

export default function ArticlePage() {
  const id = Number(useParams().id);
  const [a, setA] = useState<Article | null | undefined>(undefined);
  const [similaires, setSimilaires] = useState<ArticleApercu[]>([]);

  useEffect(() => {
    let actif = true;
    getArticle(id)
      .then((article) => {
        if (!actif) return;
        setA(article);
        getArticles({ categorie: article.categorie, exclure: id, limit: 3 })
          .then((r) => actif && setSimilaires(r.items))
          .catch(() => {});
      })
      .catch(() => actif && setA(null));
    return () => { actif = false; };
  }, [id]);

  if (a === undefined) return <LoadingSpinner message="Chargement de l'article…" />;
  if (a === null) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-16">
        <EmptyState title="Article introuvable" message="Il a peut-être été retiré." actionLabel="Voir les articles" actionHref="/articles" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="mx-auto max-w-3xl px-6">
        <Link href="/articles" className="mb-4 gap-2 font-bold text-emerald-800 hover:underline">
          <ArrowLeft size={18} aria-hidden="true" /> Articles
        </Link>
        <article className="overflow-hidden rounded-2xl border-2 border-gray-200 bg-white">
          {a.image_url && <img src={a.image_url} alt={a.image_alt ?? ""} className="max-h-[26rem] w-full object-cover" />}
          <div className="p-6 sm:p-10">
            {a.statut !== "publie" && (
              <p className={`mb-4 inline-block rounded-lg px-3 py-1.5 text-sm font-bold ${STATUTS[a.statut].classe}`}>{STATUTS[a.statut].label}</p>
            )}
            <p className="font-bold text-emerald-800">{CATEGORIES_ARTICLE[a.categorie] ?? a.categorie}</p>
            <h1 className="mt-1 text-3xl font-black leading-tight text-gray-900 sm:text-4xl">{a.titre}</h1>
            <p data-voix={`${a.auteur.nom ? `Article écrit par ${a.auteur.nom}, publié` : "Article publié"} le ${formatDate(a.publie_le ?? a.cree_le)}. Temps de lecture : ${dureeLecture(a.contenu)} min.`} className="mt-3 font-semibold text-gray-600">
              {/* Sans réseau, la copie gardée ne contient pas le nom de l'auteur */}
              {a.auteur.nom && `${a.auteur.nom}, `}{formatDate(a.publie_le ?? a.cree_le)}. Lecture : {dureeLecture(a.contenu)} min.
            </p>
            <p className="my-8 text-xl font-semibold leading-relaxed text-gray-900">{a.resume}</p>
            <TexteRiche texte={a.contenu} />
            <div className="mt-10 border-t-2 border-gray-100 pt-6"><BoutonPartager titre={a.titre} /></div>
          </div>
        </article>

        {similaires.length > 0 && (
          <section className="mt-12">
            <h2 className="mb-4 text-2xl font-black text-gray-900">À lire aussi</h2>
            <ul className="grid gap-5 sm:grid-cols-2">
              {similaires.map((s) => <li key={s.id} className="grid"><CarteArticle article={s} /></li>)}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
