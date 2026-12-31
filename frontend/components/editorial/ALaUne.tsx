"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import CarteArticle from "@/components/editorial/CarteArticle";
import CarteEvenement from "@/components/editorial/CarteEvenement";
import { getArticles, type ArticleApercu } from "@/services/articles";
import { getEvenements, type Evenement } from "@/services/evenements";

/** Accueil : prochains rendez-vous et derniers articles. Rien ne s'affiche s'il n'y en a pas. */
export default function ALaUne() {
  const [evenements, setEvenements] = useState<Evenement[]>([]);
  const [articles, setArticles] = useState<ArticleApercu[]>([]);

  useEffect(() => {
    getEvenements({ limit: 2 }).then((r) => setEvenements(r.items)).catch(() => {});
    getArticles({ limit: 3 }).then((r) => setArticles(r.items)).catch(() => {});
  }, []);

  if (evenements.length + articles.length === 0) return null;
  const lien = "font-bold text-emerald-800 hover:underline";
  return (
    <section className="mx-auto max-w-6xl space-y-12 px-6 pb-14">
      {evenements.length > 0 && (
        <div>
          <div className="mb-5 flex flex-wrap items-end justify-between gap-x-4">
            <h2 className="text-3xl font-black text-gray-900">Prochains rendez-vous</h2>
            <Link href="/agenda" className={lien}>Voir tout l&apos;agenda</Link>
          </div>
          <ul className="grid gap-5 md:grid-cols-2">{evenements.map((e) => <li key={e.id} className="grid"><CarteEvenement evenement={e} /></li>)}</ul>
        </div>
      )}
      {articles.length > 0 && (
        <div>
          <div className="mb-5 flex flex-wrap items-end justify-between gap-x-4">
            <h2 className="text-3xl font-black text-gray-900">Derniers articles</h2>
            <Link href="/articles" className={lien}>Voir tous les articles</Link>
          </div>
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{articles.map((a) => <li key={a.id} className="grid"><CarteArticle article={a} /></li>)}</ul>
        </div>
      )}
    </section>
  );
}
