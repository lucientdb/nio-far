"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { Pause, Play, SkipBack, SkipForward, Square, X } from "lucide-react";
import {
  arreterLecture, changerVitesse, chargerPreferences, dire, lirePage, mettreEnPause,
  parleEnCours, reprendre, sauter, syntheseDisponible, taire, useVoix,
} from "@/lib/voix/parole";
import { cibleLisible, decrire } from "@/lib/voix/lecture";

const bouton = "w-11 h-11 rounded-full text-gray-800 hover:bg-emerald-50 transition-colors";

/** Lecteur d'écran intégré : lecture de la page, et lecture de l'élément survolé ou ciblé. */
export default function LecteurEcran() {
  const pathname = usePathname();
  const { prefs, lecture, position, total, erreur } = useVoix();
  const actif = prefs.lecteur;

  useEffect(() => {
    chargerPreferences();
    if (!syntheseDisponible()) return;
    // Chrome charge les voix après coup : les demander tôt évite une première lecture sans voix française.
    window.speechSynthesis.getVoices();
    const clavier = (e: KeyboardEvent) => {
      if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === "KeyL") {
        e.preventDefault();
        const etat = useVoix.getState().lecture;
        if (etat === "lecture") mettreEnPause();
        else if (etat === "pause") reprendre();
        else lirePage();
      } else if (e.key === "Escape") {
        if (useVoix.getState().lecture !== "arret") arreterLecture();
        else if (parleEnCours()) taire();
      }
    };
    // Sans cela, la voix continue après la fermeture ou le rechargement de l'onglet.
    const quitter = () => arreterLecture();
    window.addEventListener("keydown", clavier);
    window.addEventListener("pagehide", quitter);
    return () => {
      window.removeEventListener("keydown", clavier);
      window.removeEventListener("pagehide", quitter);
      quitter();
    };
  }, []);

  // Changement de page : la lecture s'arrête, le lecteur annonce la nouvelle page.
  useEffect(() => {
    if (useVoix.getState().lecture !== "arret") arreterLecture();
    if (!actif || !syntheseDisponible()) return;
    const t = setTimeout(() => {
      if (parleEnCours() || useVoix.getState().lecture !== "arret") return;
      const titre = document.querySelector("#main-content h1")?.textContent?.trim();
      if (titre) dire(`Page : ${titre}`);
    }, 900);
    return () => clearTimeout(t);
  }, [pathname, actif]);

  useEffect(() => {
    if (!actif || !syntheseDisponible()) return;
    let attente: ReturnType<typeof setTimeout>;
    let dernier: Element | null = null;
    const annoncer = (el: Element) => {
      if (useVoix.getState().lecture === "lecture") return;
      const texte = decrire(el);
      if (texte) dire(texte);
    };
    const focus = (e: FocusEvent) => {
      if (!(e.target instanceof Element)) return;
      clearTimeout(attente);
      dernier = e.target;
      annoncer(e.target);
    };
    // « pointerover » couvre la souris et le premier contact du doigt.
    const survol = (e: PointerEvent) => {
      const cible = e.target instanceof Element ? cibleLisible(e.target) : null;
      if (cible === dernier) return;
      clearTimeout(attente);
      dernier = cible;
      if (cible) attente = setTimeout(() => annoncer(cible), 250);
    };
    document.addEventListener("focusin", focus);
    document.addEventListener("pointerover", survol);
    return () => {
      clearTimeout(attente);
      document.removeEventListener("focusin", focus);
      document.removeEventListener("pointerover", survol);
    };
  }, [actif]);

  if (lecture === "arret" && !erreur) return null;

  return (
    <div
      data-voix-ignorer
      className="fixed bottom-28 sm:bottom-6 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-1.5rem)] rounded-2xl border border-gray-200 bg-white shadow-2xl"
    >
      {erreur && (
        <div role="alert" className="flex items-start gap-2 px-4 py-3 text-sm font-semibold text-red-800 sm:w-96">
          <span className="flex-1">{erreur}</span>
          <button onClick={() => useVoix.setState({ erreur: "" })} aria-label="Fermer le message" className="rounded-full hover:bg-red-50">
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      )}
      {lecture !== "arret" && (
        <div role="group" aria-label="Lecture de la page" className="flex items-center gap-1 px-3 py-2">
          <button className={bouton} onClick={() => sauter(-1)} aria-label="Passage précédent"><SkipBack size={20} aria-hidden="true" /></button>
          <button
            className="w-12 h-12 rounded-full bg-emerald-700 text-white hover:bg-emerald-800 transition-colors"
            onClick={() => (lecture === "lecture" ? mettreEnPause() : reprendre())}
            aria-label={lecture === "lecture" ? "Mettre en pause" : "Reprendre la lecture"}
          >
            {lecture === "lecture" ? <Pause size={22} aria-hidden="true" /> : <Play size={22} aria-hidden="true" />}
          </button>
          <button className={bouton} onClick={() => sauter(1)} aria-label="Passage suivant"><SkipForward size={20} aria-hidden="true" /></button>
          <button className={bouton} onClick={arreterLecture} aria-label="Arrêter la lecture"><Square size={18} aria-hidden="true" /></button>
          <span className="mx-1 h-6 w-px bg-gray-200" aria-hidden="true" />
          <button className={`${bouton} text-lg font-bold`} onClick={() => changerVitesse(-1)} aria-label="Lire plus lentement">−</button>
          <span className="w-12 text-center text-sm font-bold text-gray-900" aria-label={`Vitesse ${prefs.vitesse}`}>×{String(prefs.vitesse).replace(".", ",")}</span>
          <button className={`${bouton} text-lg font-bold`} onClick={() => changerVitesse(1)} aria-label="Lire plus vite">+</button>
          <span className="hidden sm:inline pl-2 pr-1 text-xs font-semibold text-gray-600">{position + 1} / {total}</span>
        </div>
      )}
    </div>
  );
}
