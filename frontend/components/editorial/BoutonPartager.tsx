"use client";

import { useState } from "react";
import { Share2 } from "lucide-react";

export default function BoutonPartager({ titre }: { titre: string }) {
  const [message, setMessage] = useState("");

  const partager = async () => {
    const url = window.location.href;
    if (navigator.share) {
      // L'utilisateur peut fermer la fenêtre de partage : ce n'est pas une erreur
      await navigator.share({ title: titre, url }).catch(() => {});
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setMessage("Lien copié");
    } catch {
      setMessage("Copie impossible. Copiez l'adresse de la page.");
    }
  };

  return (
    <span className="inline-flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={partager}
        className="gap-2 rounded-xl border-2 border-gray-300 bg-white px-5 py-2.5 font-bold text-gray-800 transition-colors hover:border-emerald-700 hover:text-emerald-800"
      >
        <Share2 size={18} aria-hidden="true" /> Partager
      </button>
      <span role="status" className="text-sm font-semibold text-emerald-800">{message}</span>
    </span>
  );
}
