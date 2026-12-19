"use client";
import { useState } from "react";
import Link from "next/link";
import api from "@/lib/api";
import { CheckCircle, AlertCircle, Send, Star, MessageSquareHeart } from "lucide-react";

const PROFILS = [
  { value: "personne_handicapee", label: "Personne en situation de handicap" },
  { value: "proche", label: "Proche / aidant" },
  { value: "organisation", label: "Entreprise / ONG / association" },
  { value: "expert", label: "Expert / professionnel" },
  { value: "partenaire", label: "Partenaire / institution" },
  { value: "autre", label: "Autre" },
];

const NOTES = [
  { value: 1, label: "Très décevant" },
  { value: 2, label: "Décevant" },
  { value: 3, label: "Correct" },
  { value: 4, label: "Bien" },
  { value: 5, label: "Excellent" },
];

const EMPTY = {
  nom: "",
  contact: "",
  profil: "",
  note: 0,
  points_positifs: "",
  difficultes: "",
  suggestions: "",
  site_web: "",
};

const inputCls =
  "w-full rounded-xl border-2 border-gray-300 bg-white px-4 py-3 text-base text-gray-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-200";
const labelCls = "block text-base font-semibold text-gray-900 mb-2";

export default function RetourPage() {
  const [form, setForm] = useState(EMPTY);
  const [loading, setLoading] = useState(false);
  const [erreur, setErreur] = useState("");
  const [envoye, setEnvoye] = useState(false);

  const set = <K extends keyof typeof EMPTY>(k: K, v: (typeof EMPTY)[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErreur("");
    if (!form.profil) return setErreur("Choisissez votre profil.");
    if (!form.note) return setErreur("Donnez une note de 1 à 5.");
    if (!form.points_positifs.trim() && !form.difficultes.trim() && !form.suggestions.trim()) {
      return setErreur("Écrivez au moins un commentaire (ce qui vous a plu, ce qui bloque ou une suggestion).");
    }
    setLoading(true);
    try {
      await api.post("/api/retours/", {
        ...form,
        nom: form.nom || null,
        contact: form.contact || null,
        site_web: form.site_web || null,
        page: typeof document !== "undefined" ? document.referrer.slice(0, 200) || null : null,
      });
      setEnvoye(true);
      setForm(EMPTY);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setErreur("L'envoi n'a pas abouti. Vérifiez votre connexion et réessayez.");
    } finally {
      setLoading(false);
    }
  };

  if (envoye) {
    return (
      <section className="mx-auto max-w-xl px-4 py-16 text-center" aria-live="polite">
        <CheckCircle className="mx-auto h-16 w-16 text-emerald-600" aria-hidden="true" />
        <h1 className="mt-4 text-3xl font-bold text-gray-900">Merci pour votre retour !</h1>
        <p className="mt-3 text-lg text-gray-700">
          Votre avis nous aide à rendre Nio-Far plus utile et plus accessible.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Link href="/" className="rounded-xl bg-emerald-700 px-6 py-3 font-semibold text-white hover:bg-emerald-800">
            Continuer à explorer la plateforme
          </Link>
          <button
            type="button"
            onClick={() => setEnvoye(false)}
            className="rounded-xl border-2 border-emerald-700 px-6 py-3 font-semibold text-emerald-800 hover:bg-emerald-50"
          >
            Donner un autre avis
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-2xl px-4 py-10 sm:py-14">
      <div className="text-center">
        <MessageSquareHeart className="mx-auto h-12 w-12 text-emerald-600" aria-hidden="true" />
        <h1 className="mt-3 text-3xl sm:text-4xl font-bold text-gray-900">Donnez votre avis sur Nio-Far</h1>
        <p className="mt-3 text-lg text-gray-700">
          Vous venez de tester la plateforme ? Dites-nous ce qui marche et ce qui doit être amélioré.
          Pas besoin de compte, cela prend 2 minutes.
        </p>
      </div>

      <form onSubmit={submit} noValidate className="mt-10 space-y-8 rounded-2xl border border-gray-200 bg-white p-6 sm:p-8 shadow-sm">
        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <label htmlFor="nom" className={labelCls}>
              Votre nom <span className="font-normal text-gray-600">(facultatif)</span>
            </label>
            <input id="nom" className={inputCls} maxLength={120} autoComplete="name"
              value={form.nom} onChange={(e) => set("nom", e.target.value)} />
          </div>
          <div>
            <label htmlFor="contact" className={labelCls}>
              Email ou téléphone <span className="font-normal text-gray-600">(facultatif)</span>
            </label>
            <input id="contact" className={inputCls} maxLength={200} autoComplete="email"
              aria-describedby="contact-aide"
              value={form.contact} onChange={(e) => set("contact", e.target.value)} />
            <p id="contact-aide" className="mt-1 text-sm text-gray-600">Si vous acceptez qu&apos;on vous recontacte.</p>
          </div>
        </div>

        <div>
          <label htmlFor="profil" className={labelCls}>
            Vous êtes <span className="text-red-700" aria-hidden="true">*</span>
          </label>
          <select id="profil" required aria-required="true" className={inputCls}
            value={form.profil} onChange={(e) => set("profil", e.target.value)}>
            <option value="">Choisissez…</option>
            {PROFILS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
          </select>
        </div>

        <fieldset>
          <legend className={labelCls}>
            Votre note globale <span className="text-red-700" aria-hidden="true">*</span>
          </legend>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-required="true">
            {NOTES.map((n) => {
              const actif = form.note >= n.value;
              const choisi = form.note === n.value;
              return (
                <label key={n.value}
                  className={`flex cursor-pointer flex-col items-center rounded-xl border-2 px-3 py-2 focus-within:ring-2 focus-within:ring-emerald-500 ${
                    choisi ? "border-emerald-700 bg-emerald-50" : "border-gray-300 hover:border-emerald-500"}`}>
                  <input type="radio" name="note" value={n.value} className="sr-only"
                    checked={choisi} onChange={() => set("note", n.value)} />
                  <Star className={`h-8 w-8 ${actif ? "fill-amber-400 text-amber-500" : "text-gray-400"}`} aria-hidden="true" />
                  <span className="mt-1 text-xs font-medium text-gray-800">{n.value} · {n.label}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <div>
          <label htmlFor="points_positifs" className={labelCls}>Ce qui vous a plu</label>
          <textarea id="points_positifs" rows={3} maxLength={3000} className={inputCls}
            value={form.points_positifs} onChange={(e) => set("points_positifs", e.target.value)} />
        </div>
        <div>
          <label htmlFor="difficultes" className={labelCls}>Ce qui vous a bloqué ou gêné</label>
          <textarea id="difficultes" rows={3} maxLength={3000} className={inputCls}
            aria-describedby="difficultes-aide"
            value={form.difficultes} onChange={(e) => set("difficultes", e.target.value)} />
          <p id="difficultes-aide" className="mt-1 text-sm text-gray-600">
            Par exemple : une page difficile à lire, un bouton introuvable, un problème avec un lecteur d&apos;écran…
          </p>
        </div>
        <div>
          <label htmlFor="suggestions" className={labelCls}>Vos suggestions</label>
          <textarea id="suggestions" rows={3} maxLength={3000} className={inputCls}
            value={form.suggestions} onChange={(e) => set("suggestions", e.target.value)} />
        </div>

        {/* Champ piège anti-robots, invisible pour les personnes */}
        <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
          <label htmlFor="site_web">Site web</label>
          <input id="site_web" tabIndex={-1} autoComplete="off"
            value={form.site_web} onChange={(e) => set("site_web", e.target.value)} />
        </div>

        {erreur && (
          <p role="alert" className="flex items-start gap-2 rounded-xl bg-red-50 p-4 text-base text-red-800">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" /> {erreur}
          </p>
        )}

        <button type="submit" disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-6 py-4 text-lg font-semibold text-white hover:bg-emerald-800 disabled:opacity-60">
          <Send className="h-5 w-5" aria-hidden="true" />
          {loading ? "Envoi en cours…" : "Envoyer mon avis"}
        </button>
        <p className="text-center text-sm text-gray-600">
          Les champs marqués <span aria-hidden="true">*</span><span className="sr-only">d&apos;une étoile</span> sont obligatoires.
        </p>
      </form>
    </section>
  );
}
