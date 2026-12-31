"use client";
import { useEffect, useState } from "react";
import { Check, Download, X } from "lucide-react";
import {
  changerStatut, getCandidaturesRecues, messageErreur, telechargerCv, type CandidatureRecue,
} from "@/services/candidatures";
import StatutBadge from "./StatutBadge";

const PAGE = 50;

export default function CandidaturesRecues() {
  const [items, setItems] = useState<CandidatureRecue[]>([]);
  const [chargement, setChargement] = useState(true);
  const [resteAVoir, setResteAVoir] = useState(false);
  const [erreur, setErreur] = useState("");
  const [nonVerifie, setNonVerifie] = useState(false);
  const [enCours, setEnCours] = useState<number | null>(null);

  useEffect(() => {
    getCandidaturesRecues(0, PAGE)
      .then((page) => { setItems(page); setResteAVoir(page.length === PAGE); })
      .catch(async (e) => {
        if (e?.response?.status === 403) setNonVerifie(true);
        else setErreur(await messageErreur(e, "Impossible de charger les candidatures."));
      })
      .finally(() => setChargement(false));
  }, []);

  const agir = async (id: number, action: () => Promise<void>, echec: string) => {
    setErreur("");
    setEnCours(id);
    try {
      await action();
    } catch (e) {
      setErreur(await messageErreur(e, echec));
    } finally {
      setEnCours(null);
    }
  };

  const modifier = (id: number, champs: Partial<CandidatureRecue>) =>
    setItems((prev) => prev.map((c) => (c.id === id ? { ...c, ...champs } : c)));

  const ouvrirCv = (c: CandidatureRecue) =>
    agir(c.id, async () => {
      await telechargerCv(c.id);
      if (c.statut === "envoyee") modifier(c.id, { statut: "vue" });
    }, "Impossible de télécharger ce CV.");

  const repondre = (c: CandidatureRecue, statut: "retenue" | "refusee") =>
    agir(c.id, async () => modifier(c.id, await changerStatut(c.id, statut)), "Impossible d'enregistrer la réponse.");

  const voirPlus = async () => {
    try {
      const page = await getCandidaturesRecues(items.length, PAGE);
      setItems((prev) => [...prev, ...page.filter((n) => !prev.some((p) => p.id === n.id))]);
      setResteAVoir(page.length === PAGE);
    } catch (e) {
      setErreur(await messageErreur(e, "Impossible de charger la suite."));
    }
  };

  return (
    <section aria-labelledby="titre-candidatures" className="bg-white rounded-2xl border border-gray-200 p-6 mt-8">
      <h2 id="titre-candidatures" className="text-lg font-black mb-1">Candidatures reçues</h2>
      <p className="text-sm text-gray-600 mb-6">
        Les CV sont confidentiels. Utilisez-les seulement pour ce recrutement et ne les partagez pas.
      </p>
      {erreur && <p role="alert" className="mb-4 text-sm font-semibold rounded-xl px-4 py-3 bg-red-50 text-red-700">{erreur}</p>}
      {chargement && <p className="text-gray-600">Chargement…</p>}
      {nonVerifie && (
        <p className="text-sm font-semibold text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
          Votre compte n&apos;est pas encore vérifié. Vos offres sont visibles, mais elles ne peuvent pas recevoir de CV.
          L&apos;équipe Nio Far vérifie chaque organisation ; vous recevrez une notification. Vous pouvez nous écrire avec
          le formulaire de contact en bas de page.
        </p>
      )}
      {!chargement && !erreur && !nonVerifie && items.length === 0 && <p className="text-gray-600">Aucune candidature pour le moment.</p>}

      <ul className="space-y-3">
        {items.map((c) => {
          const nom = `${c.candidat.prenom} ${c.candidat.nom}`;
          return (
            <li key={c.id} className="p-4 border border-gray-200 rounded-xl">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-bold text-gray-900">{nom}</p>
                  <p className="text-sm text-gray-600">
                    {c.offre.titre} · {new Date(c.cree_le).toLocaleDateString("fr-FR")}
                  </p>
                </div>
                <StatutBadge statut={c.statut} />
              </div>
              {c.message && <p className="mt-3 text-sm text-gray-800 whitespace-pre-line break-words">{c.message}</p>}
              <div className="mt-4 flex flex-wrap gap-2">
                {c.cv_disponible ? (
                  <button onClick={() => ouvrirCv(c)} disabled={enCours === c.id} aria-label={`Télécharger le CV de ${nom}`}
                    className="flex items-center gap-2 px-4 py-2 bg-gray-900 text-white rounded-lg font-bold text-sm disabled:opacity-60">
                    <Download size={16} aria-hidden /> Télécharger le CV
                  </button>
                ) : (
                  <span className="px-4 py-2 text-sm text-gray-600">CV effacé (6 mois dépassés)</span>
                )}
                {c.statut !== "retenue" && (
                  <button onClick={() => repondre(c, "retenue")} disabled={enCours === c.id} aria-label={`Retenir ${nom}`}
                    className="flex items-center gap-2 px-4 py-2 border border-emerald-700 text-emerald-800 rounded-lg font-bold text-sm disabled:opacity-60">
                    <Check size={16} aria-hidden /> Retenir
                  </button>
                )}
                {c.statut !== "refusee" && (
                  <button onClick={() => repondre(c, "refusee")} disabled={enCours === c.id} aria-label={`Ne pas retenir ${nom}`}
                    className="flex items-center gap-2 px-4 py-2 border border-gray-300 text-gray-800 rounded-lg font-bold text-sm disabled:opacity-60">
                    <X size={16} aria-hidden /> Ne pas retenir
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {resteAVoir && (
        <button onClick={voirPlus} className="mt-4 px-4 py-2 border border-gray-300 rounded-lg font-bold text-sm">
          Voir plus de candidatures
        </button>
      )}
    </section>
  );
}
