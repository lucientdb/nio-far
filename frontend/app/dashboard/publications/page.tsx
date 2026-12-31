"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Check, Eye, Pencil, Plus, Trash2, X } from "lucide-react";
import AuthGuard from "@/components/AuthGuard";
import FormulaireArticle from "@/components/editorial/FormulaireArticle";
import FormulaireEvenement from "@/components/editorial/FormulaireEvenement";
import { getStoredUser, type UserRole } from "@/lib/auth";
import { STATUTS, formatDate, formatPeriode, messageErreur, type Statut } from "@/lib/editorial";
import { deleteArticle, getMesArticles, setStatutArticle, type Article } from "@/services/articles";
import { deleteEvenement, getMesEvenements, setStatutEvenement, type Evenement } from "@/services/evenements";

const ROLES: UserRole[] = ["admin", "expert", "entreprise", "ong"];
type Onglet = "evenements" | "articles";

const LIBELLES = {
  evenements: { titre: "Agenda", ajouter: "Ajouter un événement", vide: "Aucun événement pour le moment." },
  articles: { titre: "Articles", ajouter: "Écrire un article", vide: "Aucun article pour le moment." },
};

function Gestion() {
  const admin = getStoredUser()?.role === "admin";
  const [onglet, setOnglet] = useState<Onglet>("evenements");
  const [evenements, setEvenements] = useState<Evenement[]>([]);
  const [articles, setArticles] = useState<Article[]>([]);
  const [chargement, setChargement] = useState(true);
  // undefined : formulaire fermé ; null : nouveau contenu ; sinon le contenu à modifier
  const [edition, setEdition] = useState<Evenement | Article | null | undefined>(undefined);
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null);

  const charger = useCallback(async () => {
    try {
      const [e, a] = await Promise.all([getMesEvenements(), getMesArticles()]);
      setEvenements(e);
      setArticles(a);
    } catch {
      setMessage({ ok: false, texte: "Impossible de charger vos publications. Rechargez la page." });
    } finally {
      setChargement(false);
    }
  }, []);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- charger n'écrit l'état qu'après la réponse
  useEffect(() => { charger(); }, [charger]);

  const agir = async (action: () => Promise<void>, texte: string) => {
    try {
      await action();
      setMessage({ ok: true, texte });
      await charger();
    } catch (err) {
      setMessage({ ok: false, texte: messageErreur(err, "L'action n'a pas abouti. Réessayez.") });
    }
  };

  const enregistre = (statut: Statut) => {
    setEdition(undefined);
    setMessage({ ok: true, texte: statut === "publie" ? "C'est en ligne." : "C'est envoyé. Un administrateur va le valider avant publication." });
    charger();
  };

  const estEvenement = onglet === "evenements";
  const items: (Evenement | Article)[] = estEvenement ? evenements : articles;
  const attente = (liste: { statut: Statut }[]) => liste.filter((i) => i.statut === "en_attente").length;
  // Les contenus à valider passent en premier
  const tries = [...items].sort((a, b) => Number(b.statut === "en_attente") - Number(a.statut === "en_attente"));
  const petitBouton = "gap-1.5 rounded-lg px-3 text-sm font-bold";

  return (
    <div className="max-w-4xl">
      <h1 className="text-2xl font-black text-gray-900">Agenda et articles</h1>
      <p className="mb-6 mt-1 text-gray-700">
        {admin
          ? "Publiez vos contenus et validez ceux que proposent les experts, entreprises et ONG."
          : "Proposez un événement ou un article. Un administrateur le valide avant sa mise en ligne."}
      </p>

      <div role="group" aria-label="Type de contenu" className="mb-6 flex flex-wrap gap-2">
        {(Object.keys(LIBELLES) as Onglet[]).map((o) => {
          const n = attente(o === "evenements" ? evenements : articles);
          return (
            <button
              key={o}
              type="button"
              aria-pressed={onglet === o}
              onClick={() => { setOnglet(o); setEdition(undefined); setMessage(null); }}
              className={`rounded-xl border-2 px-4 py-2 font-bold ${onglet === o ? "border-emerald-700 bg-emerald-700 text-white" : "border-gray-300 bg-white text-gray-800 hover:border-emerald-700"}`}
            >
              {LIBELLES[o].titre}{n > 0 && ` (${n} en attente)`}
            </button>
          );
        })}
      </div>

      <div role="status">
        {message && (
          <p className={`mb-6 rounded-xl border px-4 py-3 font-semibold ${message.ok ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-red-200 bg-red-50 text-red-900"}`}>{message.texte}</p>
        )}
      </div>

      <section className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-6">
        {edition !== undefined ? (
          estEvenement
            ? <FormulaireEvenement key={edition?.id ?? "nouveau"} evenement={edition as Evenement | null} onAnnuler={() => setEdition(undefined)} onEnregistre={(e) => enregistre(e.statut)} />
            : <FormulaireArticle key={edition?.id ?? "nouveau"} article={edition as Article | null} onAnnuler={() => setEdition(undefined)} onEnregistre={(a) => enregistre(a.statut)} />
        ) : (
          <>
            <button type="button" onClick={() => { setEdition(null); setMessage(null); }} className="mb-5 gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 font-bold text-white hover:bg-emerald-800">
              <Plus size={18} aria-hidden="true" /> {LIBELLES[onglet].ajouter}
            </button>
            {chargement && <p className="py-6 text-gray-700">Chargement…</p>}
            {!chargement && items.length === 0 && <p className="py-6 text-gray-700">{LIBELLES[onglet].vide}</p>}
            <ul className="space-y-3">
              {tries.map((i) => (
                <li key={i.id} className="rounded-xl border border-gray-300 p-4">
                  <span className={`rounded-md px-2 py-1 text-xs font-bold ${STATUTS[i.statut].classe}`}>{STATUTS[i.statut].label}</span>
                  <p className="mt-2 font-black text-gray-900">{i.titre}</p>
                  <p className="text-sm text-gray-700">
                    {"debut" in i ? formatPeriode(i.debut, i.fin) : `Écrit le ${formatDate(i.cree_le)}`}
                    {admin && `. Proposé par ${i.auteur.nom}.`}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {admin && i.statut !== "publie" && (
                      <button type="button" className={`${petitBouton} bg-emerald-700 text-white hover:bg-emerald-800`} aria-label={`Publier « ${i.titre} »`}
                        onClick={() => agir(() => (estEvenement ? setStatutEvenement : setStatutArticle)(i.id, "publie"), "C'est en ligne.")}>
                        <Check size={16} aria-hidden="true" /> Publier
                      </button>
                    )}
                    {admin && i.statut !== "refuse" && (
                      <button type="button" className={`${petitBouton} text-gray-800 hover:bg-gray-100`} aria-label={`${i.statut === "publie" ? "Retirer du site" : "Refuser"} « ${i.titre} »`}
                        onClick={() => agir(() => (estEvenement ? setStatutEvenement : setStatutArticle)(i.id, "refuse"), i.statut === "publie" ? "Retiré du site." : "Refusé. L'auteur est prévenu.")}>
                        <X size={16} aria-hidden="true" /> {i.statut === "publie" ? "Retirer du site" : "Refuser"}
                      </button>
                    )}
                    <Link href={estEvenement ? `/agenda/${i.id}` : `/articles/${i.id}`} className={`${petitBouton} text-gray-800 hover:bg-gray-100`} aria-label={`Voir « ${i.titre} »`}>
                      <Eye size={16} aria-hidden="true" /> Voir
                    </Link>
                    <button type="button" className={`${petitBouton} text-gray-800 hover:bg-gray-100`} aria-label={`Modifier « ${i.titre} »`} onClick={() => { setEdition(i); setMessage(null); }}>
                      <Pencil size={16} aria-hidden="true" /> Modifier
                    </button>
                    <button type="button" className={`${petitBouton} text-red-700 hover:bg-red-50`} aria-label={`Supprimer « ${i.titre} »`}
                      onClick={() => {
                        if (window.confirm(`Supprimer « ${i.titre} » ?\n\nCette action est définitive.`)) {
                          agir(() => (estEvenement ? deleteEvenement : deleteArticle)(i.id), "Supprimé.");
                        }
                      }}>
                      <Trash2 size={16} aria-hidden="true" /> Supprimer
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}

export default function PublicationsPage() {
  return <AuthGuard allowedRoles={ROLES}><Gestion /></AuthGuard>;
}
