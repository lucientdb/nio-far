"use client";

import { useState } from "react";
import { CheckCircle, AlertCircle, Send } from "lucide-react";

/**
 * Formulaire de contact envoyé par Web3Forms (https://web3forms.com).
 * La clé d'accès Web3Forms est publique par conception : elle ne permet que d'envoyer
 * un message vers l'adresse e-mail choisie lors de sa création. La variable
 * NEXT_PUBLIC_WEB3FORMS_KEY du projet Vercel du site, si elle est définie, la remplace.
 */
const ACCESS_KEY = process.env.NEXT_PUBLIC_WEB3FORMS_KEY || "0ef54c19-803b-4fc4-9c88-5f5d5f783474";

const inputCls =
  "w-full rounded-lg border-2 border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-200";

type Etat = "idle" | "envoi" | "ok" | "erreur";

export default function ContactForm() {
  const [etat, setEtat] = useState<Etat>("idle");
  const [erreur, setErreur] = useState("");

  if (!ACCESS_KEY) return null;

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    if (data.get("botcheck")) return; // robot
    setEtat("envoi");
    setErreur("");
    data.append("access_key", ACCESS_KEY);
    data.append("subject", "Nio-Far : nouveau message depuis le site");
    data.append("from_name", "Site Nio-Far");
    try {
      const res = await fetch("https://api.web3forms.com/submit", { method: "POST", body: data });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.success) {
        setEtat("ok");
        form.reset();
      } else {
        setEtat("erreur");
        setErreur(json?.body?.message || json?.message || "L'envoi a échoué.");
      }
    } catch {
      setEtat("erreur");
      setErreur("Pas de connexion. Réessayez dans un instant.");
    }
  };

  if (etat === "ok") {
    return (
      <p role="status" className="flex items-start gap-2 rounded-lg bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">
        <CheckCircle className="h-5 w-5 shrink-0" aria-hidden="true" /> Merci, votre message a bien été envoyé.
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-3" aria-label="Nous écrire">
      <div>
        <label htmlFor="contact-nom" className="block text-sm font-semibold text-gray-800 mb-1">Nom</label>
        <input id="contact-nom" name="name" required maxLength={120} autoComplete="name" className={inputCls} />
      </div>
      <div>
        <label htmlFor="contact-email" className="block text-sm font-semibold text-gray-800 mb-1">E-mail</label>
        <input id="contact-email" name="email" type="email" required maxLength={200} autoComplete="email" className={inputCls} />
      </div>
      <div>
        <label htmlFor="contact-message" className="block text-sm font-semibold text-gray-800 mb-1">Message</label>
        <textarea id="contact-message" name="message" required rows={3} maxLength={3000} className={inputCls} />
      </div>
      {/* Champ piège anti-robots (invisible) */}
      <input type="checkbox" name="botcheck" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      {etat === "erreur" && (
        <p role="alert" className="flex items-start gap-2 text-sm font-semibold text-red-700">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" /> {erreur}
        </p>
      )}
      <button
        type="submit"
        disabled={etat === "envoi"}
        className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-60"
      >
        <Send className="h-4 w-4" aria-hidden="true" />
        {etat === "envoi" ? "Envoi…" : "Envoyer"}
      </button>
      <p className="text-xs text-gray-500">
        Vos données servent uniquement à vous répondre.{" "}
        <a href="/confidentialite" className="underline hover:text-emerald-700">Confidentialité</a>
      </p>
    </form>
  );
}
