import Link from "next/link";
import { CATEGORIES_ARTICLE, formatDate } from "@/lib/editorial";
import type { ArticleApercu } from "@/services/articles";

export default function CarteArticle({ article: a, niveau: Titre = "h3" }: { article: ArticleApercu; niveau?: "h2" | "h3" }) {
  return (
    <article data-voix-carte className="relative flex flex-col overflow-hidden rounded-2xl border-2 border-gray-200 bg-white transition-colors focus-within:border-emerald-700 hover:border-emerald-700">
      {/* L'image répète le sujet du titre : elle est décrite dans l'article lui-même */}
      {a.image_url && <img src={a.image_url} alt="" loading="lazy" className="aspect-[16/9] w-full object-cover" />}
      <div className="flex flex-1 flex-col p-5">
        <p data-voix={`Article, rubrique ${CATEGORIES_ARTICLE[a.categorie] ?? a.categorie}.`} className="text-sm font-bold text-emerald-800">{CATEGORIES_ARTICLE[a.categorie] ?? a.categorie}</p>
        <Titre className="mt-1 text-lg font-black leading-snug text-gray-900">
          <Link href={`/articles/${a.id}`} className="!inline after:absolute after:inset-0 after:rounded-2xl">{a.titre}</Link>
        </Titre>
        <p className="mt-2 line-clamp-3 text-base text-gray-700">{a.resume}</p>
        <p data-voix={`${a.auteur.nom ? `Écrit par ${a.auteur.nom}, publié` : "Publié"} le ${formatDate(a.publie_le ?? a.cree_le)}.`} className="mt-auto pt-4 text-sm font-semibold text-gray-600">
          {a.auteur.nom && `${a.auteur.nom}, `}{formatDate(a.publie_le ?? a.cree_le)}
        </p>
      </div>
    </article>
  );
}
