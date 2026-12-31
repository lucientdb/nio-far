"use client";
import { useEffect, useState } from "react";
import { ShieldCheck, ShieldOff } from "lucide-react";
import { ROLE_LABELS } from "@/lib/auth";
import { messageErreur } from "@/services/candidatures";
import {
  getComptesAVerifier, getRecruteursVerifies, retirerVerification, verifierCompte, type CompteAVerifier,
} from "@/services/verifications";

const nomAffiche = (c: CompteAVerifier) => c.entreprise_nom || `${c.prenom} ${c.nom}`;

export default function VerificationComptes() {
  const [enAttente, setEnAttente] = useState<CompteAVerifier[]>([]);
  const [verifies, setVerifies] = useState<CompteAVerifier[]>([]);
  const [chargement, setChargement] = useState(true);
  const [enCours, setEnCours] = useState<number | null>(null);
  const [erreur, setErreur] = useState("");
  const [info, setInfo] = useState("");

  const [version, setVersion] = useState(0); // augmenté pour recharger les listes

  useEffect(() => {
    Promise.all([getComptesAVerifier(), getRecruteursVerifies()])
      .then(([a, v]) => { setEnAttente(a); setVerifies(v); })
      .catch(async (e) => setErreur(await messageErreur(e, "Impossible de charger les comptes.")))
      .finally(() => setChargement(false));
  }, [version]);

  const agir = async (c: CompteAVerifier, action: (id: number) => Promise<void>, succes: string) => {
    setErreur("");
    setInfo("");
    setEnCours(c.id);
    try {
      await action(c.id);
      setInfo(succes);
      setVersion((n) => n + 1);
    } catch (e) {
      setErreur(await messageErreur(e, "Une erreur est survenue. Réessayez."));
    } finally {
      setEnCours(null);
    }
  };

  const ligne = (c: CompteAVerifier, bouton: React.ReactNode) => (
    <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 p-4 border border-gray-200 rounded-xl">
      <div className="min-w-0">
        <p className="font-bold text-gray-900 break-words">{nomAffiche(c)}</p>
        <p className="text-sm text-gray-600 break-all">
          {ROLE_LABELS[c.role]} · {c.email} · inscrit le {new Date(c.cree_le).toLocaleDateString("fr-FR")}
        </p>
      </div>
      {bouton}
    </li>
  );

  return (
    <section className="bg-white rounded-2xl border border-gray-200 p-6">
      <p role="status" className={info ? "mb-4 text-sm font-semibold rounded-xl px-4 py-3 bg-emerald-50 text-emerald-800" : "sr-only"}>{info}</p>
      {erreur && <p role="alert" className="mb-4 text-sm font-semibold rounded-xl px-4 py-3 bg-red-50 text-red-700">{erreur}</p>}

      <h2 className="text-lg font-black mb-4">Comptes à vérifier ({enAttente.length})</h2>
      {chargement && <p className="text-gray-600">Chargement…</p>}
      {!chargement && !erreur && enAttente.length === 0 && <p className="text-gray-600">Aucun compte en attente.</p>}
      <ul className="space-y-3">
        {enAttente.map((c) => ligne(c,
          <button onClick={() => agir(c, verifierCompte, `${nomAffiche(c)} est maintenant vérifié.`)} disabled={enCours === c.id}
            aria-label={`Vérifier ${nomAffiche(c)} (${c.email})`}
            className="flex items-center gap-2 px-4 py-2 bg-emerald-700 text-white rounded-lg font-bold text-sm disabled:opacity-60">
            <ShieldCheck size={16} aria-hidden /> Vérifier
          </button>))}
      </ul>

      <h2 className="text-lg font-black mt-8 mb-4">Recruteurs vérifiés ({verifies.length})</h2>
      <ul className="space-y-3">
        {verifies.map((c) => ligne(c,
          <button onClick={() => agir(c, retirerVerification, `La vérification de ${nomAffiche(c)} est retirée.`)} disabled={enCours === c.id}
            aria-label={`Retirer la vérification de ${nomAffiche(c)} (${c.email})`}
            className="flex items-center gap-2 px-4 py-2 border border-gray-300 text-gray-800 rounded-lg font-bold text-sm disabled:opacity-60">
            <ShieldOff size={16} aria-hidden /> Retirer
          </button>))}
      </ul>
    </section>
  );
}
