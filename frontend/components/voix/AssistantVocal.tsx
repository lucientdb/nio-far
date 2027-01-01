"use client";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Mic, MicOff, Send, X } from "lucide-react";
import { getDashboardPath, getStoredUser, isAuthenticated, logout } from "@/lib/auth";
import { adresseRecherche, interpreter, type ActionAffichage, type Commande } from "@/lib/voix/commandes";
import { estChamp, nomAccessible } from "@/lib/voix/lecture";
import { actionner, attendreRecherche, dicterDans, estSensible, remplir, trouverElement } from "@/lib/voix/page";
import {
  arreterLecture, changerVitesse, dire, lirePage, mettreEnPause, reglerPreferences,
  reprendre, sauter, syntheseDisponible, taire, useVoix,
} from "@/lib/voix/parole";

/* Reconnaissance vocale : absente des types TypeScript standard. */
type ResultatVoix = { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> };
type Reconnaissance = {
  lang: string;
  interimResults: boolean;
  onresult: ((e: ResultatVoix) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  abort(): void;
};
type FenetreVoix = Window & { SpeechRecognition?: new () => Reconnaissance; webkitSpeechRecognition?: new () => Reconnaissance };

const classeReconnaissance = () => {
  const w = window as FenetreVoix;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};
const sansAbonnement = () => () => {};

const ERREURS: Record<string, string> = {
  "not-allowed": "Le micro est bloqué. Autorisez-le dans les réglages de votre navigateur, ou écrivez votre commande.",
  "service-not-allowed": "La reconnaissance vocale est désactivée sur ce navigateur. Écrivez votre commande.",
  "audio-capture": "Aucun micro trouvé. Branchez un micro ou écrivez votre commande.",
  "language-not-supported": "Votre navigateur ne reconnaît pas le français. Écrivez votre commande.",
  network: "La reconnaissance vocale a besoin d'internet. Écrivez votre commande.",
  "no-speech": "Je n'ai rien entendu. Appuyez sur le micro et réessayez.",
};

const EXEMPLES = ["Ouvre les offres d'emploi", "Cherche transport dans services", "Lis la page", "Agrandis le texte", "Clique sur se connecter", "Où suis-je ?"];

const REPONSE_AFFICHAGE: Record<ActionAffichage, string> = {
  agrandir: "Texte agrandi.",
  reduire: "Texte réduit.",
  "contraste-on": "Contraste élevé activé.",
  "contraste-off": "Contraste élevé désactivé.",
  "espacement-on": "Espacement des lettres activé.",
  "espacement-off": "Espacement des lettres désactivé.",
  reinitialiser: "Affichage réinitialisé.",
};

const AIDE =
  "Vous pouvez dire : ouvre le forum, ou une autre page. Cherche, suivi d'un mot. Lis la page, pause, reprends, stop. " +
  "Descends, monte, retour. Clique sur, suivi du nom d'un bouton. Écris, suivi de votre texte, dans le champ choisi. " +
  "Agrandis le texte, ou contraste élevé. Où suis-je.";

/** `muet` : ne pas répondre à voix haute (la lecture de la page parle déjà). `finir` : ne pas rouvrir le micro. */
type Reponse = { texte: string; muet?: boolean; finir?: boolean };

export default function AssistantVocal() {
  const router = useRouter();
  const pathname = usePathname();
  const { prefs } = useVoix();
  const microPossible = useSyncExternalStore(sansAbonnement, () => Boolean(classeReconnaissance()), () => false);
  const [ouvert, setOuvert] = useState(false);
  const [ecoute, setEcoute] = useState(false);
  const [entendu, setEntendu] = useState("");
  const [reponse, setReponse] = useState("");
  const [saisie, setSaisie] = useState("");

  const session = useRef<Reconnaissance | null>(null);
  const ouvertRef = useRef(false);
  const confirmation = useRef<{ nom: string; faire: () => void } | null>(null);
  const dernierChamp = useRef<Element | null>(null);
  const boutonRef = useRef<HTMLButtonElement>(null);
  const champRef = useRef<HTMLInputElement>(null);
  const ecouterRef = useRef<() => void>(() => {});

  // Le champ où dicter : le dernier utilisé dans la page, hors de l'assistant.
  useEffect(() => {
    const focus = (e: FocusEvent) => {
      const el = e.target as Element;
      if (estChamp(el) && !el.closest("[data-voix-ignorer]")) dernierChamp.current = el;
    };
    document.addEventListener("focusin", focus);
    return () => document.removeEventListener("focusin", focus);
  }, []);

  // Une confirmation ne vaut que pour la page où elle a été demandée.
  useEffect(() => {
    confirmation.current = null;
  }, [pathname]);

  const couperMicro = useCallback(() => {
    const s = session.current;
    session.current = null;
    s?.abort();
    setEcoute(false);
  }, []);

  const fermer = useCallback(() => {
    couperMicro();
    confirmation.current = null;
    ouvertRef.current = false;
    setOuvert(false);
    boutonRef.current?.focus();
  }, [couperMicro]);

  const executer = async (c: Commande): Promise<Reponse> => {
    const attendue = confirmation.current;
    confirmation.current = null;
    switch (c.type) {
      case "oui":
        if (!attendue) return { texte: "Il n'y a rien à confirmer." };
        attendue.faire();
        return { texte: `C'est fait : ${attendue.nom}.` };
      case "non":
        return { texte: attendue ? "Annulé." : "D'accord." };
      case "aller":
        router.push(c.destination.href);
        return { texte: `J'ouvre : ${c.destination.nom}.` };
      case "espace": {
        const user = getStoredUser();
        router.push(isAuthenticated() && user ? getDashboardPath(user.role) : "/connexion");
        return { texte: isAuthenticated() ? "J'ouvre votre espace." : "Connectez-vous d'abord. J'ouvre la page de connexion." };
      }
      case "retour":
        router.back();
        return { texte: "Page précédente." };
      case "deconnexion":
        if (!isAuthenticated()) return { texte: "Vous n'êtes pas connecté." };
        confirmation.current = { nom: "déconnexion", faire: () => { logout(); router.push("/"); } };
        return { texte: "Voulez-vous vous déconnecter ? Dites oui ou non." };
      case "defiler": {
        const pas = window.innerHeight * 0.8;
        if (c.action === "debut") window.scrollTo({ top: 0 });
        else if (c.action === "fin") window.scrollTo({ top: document.documentElement.scrollHeight });
        else window.scrollBy({ top: c.action === "bas" ? pas : -pas });
        return { texte: { debut: "Haut de la page.", fin: "Bas de la page.", bas: "Je descends.", haut: "Je monte." }[c.action] };
      }
      case "affichage":
        window.dispatchEvent(new CustomEvent<ActionAffichage>("niofar-affichage", { detail: c.action }));
        return { texte: REPONSE_AFFICHAGE[c.action] };
      case "lecteur":
        reglerPreferences({ lecteur: c.actif });
        return { texte: c.actif ? "Lecteur d'écran activé." : "Lecteur d'écran désactivé." };
      case "lecture": {
        if (!syntheseDisponible()) return { texte: "Votre navigateur ne sait pas lire à voix haute." };
        const rien = { texte: "Aucune lecture en cours. Dites : lis la page." };
        switch (c.action) {
          case "page": return lirePage() ? { texte: "Lecture de la page.", muet: true, finir: true } : { texte: "Il n'y a rien à lire ici." };
          case "reprendre": return reprendre() ? { texte: "Je reprends la lecture.", muet: true, finir: true } : rien;
          case "suivant": return sauter(1) ? { texte: "Passage suivant.", muet: true, finir: true } : rien;
          case "precedent": return sauter(-1) ? { texte: "Passage précédent.", muet: true, finir: true } : rien;
          case "pause": mettreEnPause(); return { texte: "Lecture en pause. Dites : reprends.", muet: true };
          case "stop": arreterLecture(); return { texte: "Lecture arrêtée.", muet: true, finir: true };
          case "plus-vite": return { texte: `Vitesse ${String(changerVitesse(1)).replace(".", ",")}.`, muet: useVoix.getState().lecture === "lecture" };
          case "moins-vite": return { texte: `Vitesse ${String(changerVitesse(-1)).replace(".", ",")}.`, muet: useVoix.getState().lecture === "lecture" };
        }
      }
      case "position": {
        const titres = (s: string) => Array.from(document.querySelectorAll(`#main-content ${s}`)).map((e) => e.textContent?.trim()).filter(Boolean);
        const parties = titres("h2").slice(0, 5);
        return { texte: `Vous êtes sur : ${titres("h1")[0] ?? document.title}.${parties.length ? ` Parties : ${parties.join(", ")}.` : ""}` };
      }
      case "chercher": {
        const chemin = c.destination?.href ?? pathname;
        // Sans rubrique citée : la recherche de la page si elle en a une, sinon celle du site.
        const adresse = adresseRecherche(c.texte, c.destination);
        let champ: HTMLInputElement | null = null;
        if (chemin !== "/recherche" && !(c.destination && adresse)) {
          if (chemin !== window.location.pathname) router.push(chemin);
          champ = await attendreRecherche(chemin, c.destination ? 10000 : 0);
        }
        if (!champ) {
          if (!adresse) return { texte: "Je n'ai pas trouvé de recherche sur cette page." };
          router.push(adresse);
          return { texte: `Je cherche : ${c.texte}. Dites « lis la page » pour entendre les résultats.` };
        }
        remplir(champ, c.texte);
        champ.scrollIntoView({ block: "center" });
        if (c.destination) {
          // Une rubrique sans contenu retire sa recherche une fois chargée : ne pas annoncer de résultats.
          await new Promise((r) => setTimeout(r, 800));
          if (!champ.isConnected) return { texte: `La rubrique ${c.destination.nom} est vide pour le moment.` };
        }
        return { texte: `Je cherche : ${c.texte}. Dites « lis la page » pour entendre les résultats.` };
      }
      case "ecrire":
        if (dicterDans(dernierChamp.current, c.texte)) return { texte: `Écrit : ${c.texte}.` };
        return { texte: "Choisissez d'abord un champ. Dites : clique sur, puis le nom du champ. Les mots de passe ne se dictent pas." };
      case "activer": {
        const el = trouverElement(c.cible);
        if (!el) return { texte: `Je ne trouve pas « ${c.cible} » sur cette page.` };
        const nom = nomAccessible(el);
        if (estSensible(el)) {
          confirmation.current = { nom, faire: () => { if (el.isConnected) actionner(el); } };
          return { texte: `Confirmer « ${nom} » ? Dites oui ou non.` };
        }
        actionner(el);
        return { texte: estChamp(el) ? `Champ : ${nom}. Dites : écris, puis votre texte.` : `${nom}.` };
      }
      case "aide":
        return { texte: AIDE };
      case "fermer":
        fermer();
        return { texte: "Assistant fermé.", finir: true };
      case "inconnue":
        return { texte: c.texte ? `Je n'ai pas compris « ${c.texte} ». Dites : aide.` : "Je n'ai rien compris. Dites : aide." };
    }
  };

  const traiter = async (phrase: string, parVoix: boolean) => {
    setEntendu(phrase);
    const r = await executer(interpreter(phrase));
    setReponse(r.texte);
    const suite = () => {
      if (parVoix && !r.finir && ouvertRef.current && useVoix.getState().prefs.continu) ecouterRef.current();
    };
    if (useVoix.getState().prefs.reponses && !r.muet) dire(r.texte, suite);
    else suite();
  };

  const ecouter = () => {
    const Classe = classeReconnaissance();
    if (!Classe) return;
    couperMicro();
    // Le micro ne doit pas entendre la voix du site.
    if (useVoix.getState().lecture === "lecture") mettreEnPause();
    else taire();
    const rec = new Classe();
    let final = "";
    rec.lang = "fr-FR";
    rec.interimResults = true;
    rec.onresult = (e) => {
      if (session.current !== rec) return;
      const morceaux = Array.from(e.results);
      setEntendu(morceaux.map((m) => m[0].transcript).join(" "));
      final = morceaux.filter((m) => m.isFinal).map((m) => m[0].transcript).join(" ");
    };
    rec.onerror = (e) => {
      if (session.current !== rec || e.error === "aborted") return;
      session.current = null;
      setEcoute(false);
      setReponse(ERREURS[e.error] ?? "Le micro s'est arrêté. Réessayez ou écrivez votre commande.");
    };
    rec.onend = () => {
      if (session.current !== rec) return;
      session.current = null;
      setEcoute(false);
      if (final.trim()) void traiter(final, true);
      else setReponse(ERREURS["no-speech"]);
    };
    session.current = rec;
    setEntendu("");
    setReponse("");
    try {
      rec.start();
      setEcoute(true);
    } catch {
      session.current = null;
      setReponse("Le micro n'a pas pu démarrer. Réessayez.");
    }
  };

  // Les écouteurs et rappels différés utilisent toujours la version à jour.
  const basculerRef = useRef<() => void>(() => {});
  useEffect(() => {
    ecouterRef.current = ecouter;
    basculerRef.current = basculer;
  });

  function basculer() {
    if (ecoute) {
      couperMicro();
      return;
    }
    const premier = !ouvert;
    ouvertRef.current = true;
    setOuvert(true);
    if (microPossible && prefs.consentement) ecouter();
    else if (premier) setTimeout(() => champRef.current?.focus(), 50);
  }

  useEffect(() => {
    const clavier = (e: KeyboardEvent) => {
      if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === "KeyV") {
        e.preventDefault();
        basculerRef.current();
      }
    };
    window.addEventListener("keydown", clavier);
    return () => {
      window.removeEventListener("keydown", clavier);
      const s = session.current;
      session.current = null;
      s?.abort();
    };
  }, []);

  return (
    <div data-voix-ignorer>
      <button
        ref={boutonRef}
        onClick={basculer}
        aria-label={ecoute ? "Arrêter l'écoute" : "Assistant vocal"}
        aria-expanded={ouvert}
        className={`fixed bottom-8 left-6 z-50 h-14 w-14 rounded-full text-white shadow-[0_0_20px_rgba(0,0,0,0.3)] transition-all hover:scale-110 focus:outline-none focus:ring-4 focus:ring-emerald-700 focus:ring-offset-2 ${
          ecoute ? "bg-red-600 motion-safe:animate-pulse" : "bg-emerald-700 hover:bg-emerald-800"
        }`}
      >
        <Mic size={26} aria-hidden="true" />
      </button>

      {ouvert && (
        <div
          role="dialog"
          aria-label="Assistant vocal"
          onKeyDown={(e) => { if (e.key === "Escape") fermer(); }}
          className="fixed bottom-24 left-6 z-50 w-80 max-w-[calc(100vw-3rem)] max-h-[calc(100dvh-8rem)] overflow-y-auto rounded-2xl border border-gray-200 bg-white shadow-2xl"
        >
          <div className="flex items-center justify-between border-b border-gray-100 bg-gray-50 px-5 py-3">
            <p className="text-sm font-semibold text-gray-900">Assistant vocal</p>
            <button onClick={fermer} aria-label="Fermer l'assistant vocal" className="rounded-full text-gray-600 hover:bg-gray-200">
              <X size={18} aria-hidden="true" />
            </button>
          </div>

          <div className="flex flex-col gap-4 p-5">
            {microPossible && !prefs.consentement && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-gray-800">
                <p>
                  Votre voix sera transformée en texte par le service de votre navigateur (Google, Apple ou Microsoft).
                  Nio Far n&apos;enregistre rien.
                </p>
                <button
                  onClick={() => { reglerPreferences({ consentement: true }); ecouter(); }}
                  className="mt-3 w-full gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 font-bold text-white hover:bg-emerald-800"
                >
                  <Mic size={16} aria-hidden="true" /> Activer le micro
                </button>
              </div>
            )}
            {!microPossible && (
              <p className="flex items-start gap-2 text-sm text-gray-700">
                <MicOff size={18} aria-hidden="true" className="mt-0.5 flex-shrink-0" />
                Ce navigateur ne reconnaît pas la voix. Écrivez votre commande, ou utilisez Chrome, Edge ou Safari.
              </p>
            )}

            <div role="status" className="text-sm">
              {ecoute && <p className="font-bold text-red-700">Je vous écoute…</p>}
              {entendu && <p className="mt-1 text-gray-700">« {entendu} »</p>}
              {reponse && <p className="mt-1 font-semibold text-gray-900">{reponse}</p>}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!saisie.trim()) return;
                couperMicro();
                void traiter(saisie, false);
                setSaisie("");
              }}
              className="flex gap-2"
            >
              <input
                ref={champRef}
                value={saisie}
                onChange={(e) => setSaisie(e.target.value)}
                aria-label="Écrire une commande"
                placeholder="Écrire une commande"
                className="min-w-0 flex-1 rounded-xl border border-gray-300 px-3 py-2 text-sm"
              />
              <button type="submit" aria-label="Valider la commande" className="rounded-xl bg-gray-900 text-white hover:bg-gray-700">
                <Send size={16} aria-hidden="true" />
              </button>
            </form>

            <div>
              <p className="mb-2 text-xs font-semibold text-gray-600">Essayez</p>
              <div className="flex flex-wrap gap-2">
                {EXEMPLES.map((ex) => (
                  <button
                    key={ex}
                    onClick={() => { couperMicro(); void traiter(ex, false); }}
                    className="rounded-xl border border-gray-200 px-3 text-xs font-semibold text-gray-700 hover:bg-emerald-50"
                  >
                    {ex}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-1 border-t border-gray-100 pt-3 text-sm text-gray-700">
              <label className="flex min-h-11 items-center gap-3">
                <input type="checkbox" checked={prefs.reponses} onChange={(e) => reglerPreferences({ reponses: e.target.checked })} className="h-5 w-5 accent-emerald-700" />
                Réponses à voix haute
              </label>
              {microPossible && (
                <label className="flex min-h-11 items-center gap-3">
                  <input type="checkbox" checked={prefs.continu} onChange={(e) => reglerPreferences({ continu: e.target.checked })} className="h-5 w-5 accent-emerald-700" />
                  Garder le micro ouvert après chaque commande
                </label>
              )}
              <p className="text-xs text-gray-600">Raccourci : Alt + V</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
