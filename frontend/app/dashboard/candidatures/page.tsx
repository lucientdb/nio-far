"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Download, Trash2 } from "lucide-react";
import StatutBadge from "@/components/candidatures/StatutBadge";
import {
  getMesCandidatures, messageErreur, retirerCandidature, telechargerCv, type Candidature,
} from "@/services/candidatures";

const jour = (iso: string) => new Date(iso).toLocaleDateString("fr-FR");

export default function MesCandidaturesPage() {
  const [items, setItems] = useState<Candidature[]>([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState("");
  const [info, setInfo] = useState("");
  // Retrait en deux temps : l'effacement du CV est définitif
  const [aConfirmer, setAConfirmer] = useState<number | null>(null);

  useEffect(() => {
    getMesCandidatures()
      .then(setItems)
      .catch(async (e) => setErreur(await messageErreur(e, "Impossible de charger vos candidatures.")))
      .finally(() => setChargement(false));
  }, []);

  const telecharger = async (id: number) => {
    setErreur("");
    try {
      await telechargerCv(id);
    } catch (e) {
      setErreur(await messageErreur(e, "Impossible de télécharger ce CV."));
    }
  };

  const retirer = async (id: number) => {
    setErreur("");
    try {
      await retirerCandidature(id);
      setItems((prev) => prev.filter((c) => c.id !== id));
      setInfo("Candidature retirée. Votre CV a été effacé.");
    } catch (e) {
      setErreur(await messageErreur(e, "Impossible de retirer cette candidature."));
    } finally {
      setAConfirmer(null);
    }
  };

  return (
    <div>
      <h1 className="text-2xl font-black text-gray-900 mb-2">Mes candidatures</h1>
      <p className="text-gray-600 mb-8">Suivez les réponses des recruteurs et gardez la main sur votre CV.</p>

      {erreur && <p role="alert" className="mb-4 text-sm font-semibold rounded-xl px-4 py-3 bg-red-50 text-red-700">{erreur}</p>}
      <p role="status" className={info ? "mb-4 text-sm font-semibold rounded-xl px-4 py-3 bg-emerald-50 text-emerald-800" : "sr-only"}>{info}</p>
      {chargement && <p className="text-gray-600">Chargement…</p>}

      {!chargement && !erreur && items.length === 0 && (
        <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center">
          <p className="font-bold text-gray-900 mb-3">Vous n&apos;avez pas de candidature en cours.</p>
          <Link href="/emploi" className="font-bold text-emerald-700 underline">Voir les offres d&apos;emploi</Link>
        </div>
      )}

      <ul className="space-y-3">
        {items.map((c) => (
          <li key={c.id} className="bg-white border border-gray-200 rounded-2xl p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="font-bold text-gray-900">{c.offre.titre}</h2>
                <p className="text-sm text-gray-600">{c.offre.entreprise} · envoyée le {jour(c.cree_le)}</p>
              </div>
              <StatutBadge statut={c.statut} />
            </div>
            <p className="mt-3 text-sm text-gray-600">
              {c.cv_consulte_le ? `CV ouvert par le recruteur le ${jour(c.cv_consulte_le)}. ` : "CV pas encore ouvert. "}
              {c.cv_disponible ? `Il sera effacé le ${jour(c.cv_expire_le)}.` : "Il a été effacé de nos serveurs."}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {aConfirmer === c.id ? (
                <>
                  <p className="w-full text-sm font-semibold text-gray-900">
                    Retirer cette candidature ? Le recruteur ne la verra plus et votre CV sera effacé.
                  </p>
                  <button autoFocus onClick={() => retirer(c.id)} className="px-4 py-2 bg-red-700 text-white rounded-lg font-bold text-sm">
                    Oui, retirer
                  </button>
                  <button onClick={() => setAConfirmer(null)} className="px-4 py-2 border border-gray-300 rounded-lg font-bold text-sm">
                    Annuler
                  </button>
                </>
              ) : (
                <>
                  {c.cv_disponible && (
                    <button onClick={() => telecharger(c.id)} aria-label={`Revoir mon CV envoyé pour ${c.offre.titre}`}
                      className="flex items-center gap-2 px-4 py-2 border border-gray-300 text-gray-800 rounded-lg font-bold text-sm">
                      <Download size={16} aria-hidden /> Revoir mon CV
                    </button>
                  )}
                  <button onClick={() => { setInfo(""); setAConfirmer(c.id); }} aria-label={`Retirer ma candidature pour ${c.offre.titre}`}
                    className="flex items-center gap-2 px-4 py-2 text-red-700 rounded-lg font-bold text-sm hover:bg-red-50">
                    <Trash2 size={16} aria-hidden /> Retirer
                  </button>
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
