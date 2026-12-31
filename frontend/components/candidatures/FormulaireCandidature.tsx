"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle, FileText, Lock, Send } from "lucide-react";
import { CV_MAX_MO, messageErreur, postuler } from "@/services/candidatures";

const MESSAGE_MAX = 2000;

type Props = {
  jobId: number;
  entreprise: string;
  recruteurVerifie: boolean;
  onAnnuler: () => void;
};

export default function FormulaireCandidature({ jobId, entreprise, recruteurVerifie, onAnnuler }: Props) {
  const titreRef = useRef<HTMLHeadingElement>(null);
  const [cv, setCv] = useState<File | null>(null);
  const [message, setMessage] = useState("");
  const [consentement, setConsentement] = useState(false);
  const [erreur, setErreur] = useState("");
  const [etat, setEtat] = useState<"saisie" | "envoi" | "ok">("saisie");

  // Le contenu de la fenêtre change : on y amène le lecteur d'écran
  useEffect(() => { titreRef.current?.focus(); }, [etat === "ok"]); // eslint-disable-line react-hooks/exhaustive-deps

  const choisirCv = (fichier: File | null) => {
    setErreur("");
    if (fichier && !/\.(pdf|docx)$/i.test(fichier.name)) {
      setCv(null);
      setErreur("Format non accepté. Choisissez un fichier PDF ou Word (.docx).");
      return false;
    }
    if (fichier && fichier.size > CV_MAX_MO * 1024 * 1024) {
      setCv(null);
      setErreur(`Ce fichier est trop volumineux (${CV_MAX_MO} Mo maximum).`);
      return false;
    }
    setCv(fichier);
    return true;
  };

  const envoyer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cv) { setErreur("Ajoutez votre CV pour postuler."); return; }
    if (!consentement) { setErreur("Cochez la case d'accord pour transmettre votre CV."); return; }
    setErreur("");
    setEtat("envoi");
    try {
      await postuler(jobId, message, cv, consentement);
      setEtat("ok");
    } catch (err) {
      setErreur(await messageErreur(err, "Impossible d'envoyer la candidature. Réessayez."));
      setEtat("saisie");
    }
  };

  if (etat === "ok") {
    return (
      <div className="flex flex-col gap-4 bg-emerald-50 rounded-2xl p-5">
        <h3 ref={titreRef} tabIndex={-1} className="text-lg font-semibold text-emerald-900 flex items-center gap-2 focus:outline-none">
          <CheckCircle size={20} aria-hidden /> Candidature envoyée
        </h3>
        <p className="text-base text-emerald-900">
          {entreprise} a reçu votre CV. Vous serez prévenu de la réponse par une notification.
        </p>
        <Link href="/dashboard/candidatures" className="font-semibold text-emerald-800 underline">
          Suivre mes candidatures
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={envoyer} noValidate className="flex flex-col gap-5">
      <h3 ref={titreRef} tabIndex={-1} className="text-lg font-semibold text-gray-900 focus:outline-none">
        Postuler à cette offre
      </h3>

      {!recruteurVerifie && (
        <p className="flex gap-3 text-sm text-amber-900 bg-amber-50 border border-amber-200 rounded-xl p-4">
          <AlertTriangle size={18} className="flex-shrink-0 mt-0.5" aria-hidden />
          <span>
            Nio Far n&apos;a pas vérifié ce recruteur. Ne versez jamais d&apos;argent et n&apos;indiquez pas votre
            numéro de carte d&apos;identité dans votre CV.
          </span>
        </p>
      )}

      <div>
        <label htmlFor="candidature-cv" className="block text-sm font-semibold text-gray-800 mb-2">
          Votre CV (obligatoire)
        </label>
        <input
          id="candidature-cv"
          type="file"
          required
          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          aria-describedby="candidature-cv-aide"
          onChange={(e) => { if (!choisirCv(e.target.files?.[0] ?? null)) e.target.value = ""; }}
          className="w-full text-base border border-gray-300 rounded-xl p-3 file:mr-4 file:rounded-lg file:border-0 file:bg-gray-900 file:text-white file:font-semibold file:px-4 file:py-2"
        />
        <p id="candidature-cv-aide" className="text-sm text-gray-600 mt-2 flex items-center gap-1.5">
          <FileText size={14} aria-hidden /> PDF ou Word (.docx), {CV_MAX_MO} Mo maximum.
        </p>
      </div>

      <div>
        <label htmlFor="candidature-message" className="block text-sm font-semibold text-gray-800 mb-2">
          Message au recruteur (facultatif)
        </label>
        <textarea
          id="candidature-message"
          rows={4}
          maxLength={MESSAGE_MAX}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          aria-describedby="candidature-message-aide"
          className="w-full px-4 py-3 text-base border border-gray-300 rounded-xl focus:outline-none focus:border-gray-900"
        />
        <p id="candidature-message-aide" className="text-sm text-gray-600 mt-1">
          Vous pouvez y demander un aménagement. Rien ne vous oblige à parler de votre handicap.
        </p>
      </div>

      <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 flex flex-col gap-3">
        <p className="text-sm text-gray-700 flex gap-2">
          <Lock size={16} className="flex-shrink-0 mt-0.5" aria-hidden />
          <span>
            Seul l&apos;auteur de l&apos;offre peut ouvrir votre CV. Il est chiffré, effacé au bout de 6 mois, et vous
            pouvez le retirer quand vous voulez.{" "}
            <Link href="/confidentialite" target="_blank" className="underline font-semibold">En savoir plus</Link>
          </span>
        </p>
        <label className="flex gap-3 text-sm font-semibold text-gray-900 cursor-pointer">
          <input
            type="checkbox"
            required
            checked={consentement}
            onChange={(e) => setConsentement(e.target.checked)}
            className="w-5 h-5 flex-shrink-0 accent-emerald-700"
          />
          J&apos;accepte que mon CV soit transmis à {entreprise} pour cette offre.
        </label>
      </div>

      {erreur && <p role="alert" className="text-sm font-semibold rounded-xl px-4 py-3 bg-red-50 text-red-700">{erreur}</p>}

      <div className="flex flex-col-reverse sm:flex-row gap-3">
        <button
          type="button"
          onClick={onAnnuler}
          disabled={etat === "envoi"}
          className="sm:w-40 border border-gray-300 text-gray-800 font-semibold py-3.5 rounded-xl hover:border-gray-500 disabled:opacity-60"
        >
          Retour à l&apos;offre
        </button>
        <button
          type="submit"
          disabled={etat === "envoi"}
          className="flex-1 bg-gray-900 text-white font-semibold py-3.5 rounded-xl hover:bg-gray-700 flex items-center justify-center gap-2 disabled:opacity-60"
        >
          <Send size={18} aria-hidden /> {etat === "envoi" ? "Envoi en cours…" : "Envoyer ma candidature"}
        </button>
      </div>
    </form>
  );
}
