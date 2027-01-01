import { create } from "zustand";
import { prononcer } from "./phrases";
import { extraireBlocs, marquerBloc, racineLecture, type Bloc } from "./lecture";

/**
 * Moteur de lecture à voix haute (synthèse vocale du navigateur).
 * Un seul moteur pour tout le site : une nouvelle parole interrompt l'ancienne.
 */

export const VITESSES = [0.6, 0.8, 1, 1.25, 1.5, 2];
const CLE = "niofar-voix";

export type Preferences = {
  /** Lecteur d'écran : lit l'élément survolé, touché ou atteint au clavier. */
  lecteur: boolean;
  vitesse: number;
  /** L'assistant répond à voix haute. */
  reponses: boolean;
  /** Le micro se rouvre après chaque commande. */
  continu: boolean;
  /** L'utilisateur a accepté l'usage du micro. */
  consentement: boolean;
};

const DEFAUTS: Preferences = { lecteur: false, vitesse: 1, reponses: true, continu: false, consentement: false };

type EtatVoix = {
  prefs: Preferences;
  lecture: "arret" | "lecture" | "pause";
  position: number;
  total: number;
  erreur: string;
};

export const useVoix = create<EtatVoix>(() => ({
  prefs: DEFAUTS,
  lecture: "arret",
  position: 0,
  total: 0,
  erreur: "",
}));

export function chargerPreferences() {
  try {
    const lu = JSON.parse(localStorage.getItem(CLE) || "{}");
    const prefs = { ...DEFAUTS };
    for (const c of ["lecteur", "reponses", "continu", "consentement"] as const) {
      if (typeof lu[c] === "boolean") prefs[c] = lu[c];
    }
    if (VITESSES.includes(lu.vitesse)) prefs.vitesse = lu.vitesse;
    useVoix.setState({ prefs });
  } catch {
    /* stockage indisponible ou abîmé : réglages par défaut */
  }
}

export function reglerPreferences(modif: Partial<Preferences>) {
  const prefs = { ...useVoix.getState().prefs, ...modif };
  useVoix.setState({ prefs });
  try {
    localStorage.setItem(CLE, JSON.stringify(prefs));
  } catch {
    /* navigation privée : le réglage vaut pour cette visite */
  }
}

export function syntheseDisponible(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
}

/** Pages au contenu personnel : jamais envoyé à une voix hébergée en ligne. */
const PAGES_PRIVEES = /^\/(messages|profil|dashboard|connexion|inscription)(\/|$)/;

const MESSAGE_VOIX_PRIVEE =
  "Votre appareil n'a pas de voix française installée. Pour protéger vos données, cette page n'est pas lue par une voix en ligne. Installez une voix française dans les réglages de votre appareil.";

/** `null` : laisser la voix par défaut. `"refus"` : seule une voix en ligne existe et la page est privée. */
function choisirVoix(): SpeechSynthesisVoice | null | "refus" {
  const toutes = window.speechSynthesis.getVoices();
  const fr = toutes.filter((v) => /^fr\b/i.test(v.lang.replace("_", "-")));
  const locale = fr.find((v) => v.localService);
  if (locale) return locale;
  if (toutes.length > 0 && PAGES_PRIVEES.test(window.location.pathname)) return "refus";
  return fr[0] ?? null;
}

/** Phrases courtes : Chrome coupe les énoncés de plus de 15 secondes environ. */
export function decouper(texte: string, max = 180): string[] {
  const phrases = prononcer(texte).match(/[^.!?;:…]+[.!?;:…]*\s*/g) ?? [];
  const sortie: string[] = [];
  let courant = "";
  const pousser = () => {
    if (courant.trim()) sortie.push(courant.trim());
    courant = "";
  };
  for (const phrase of phrases) {
    if ((courant + phrase).length <= max) {
      courant += phrase;
      continue;
    }
    pousser();
    for (const mot of phrase.split(" ")) {
      if (courant && (courant + mot).length > max) pousser();
      courant += mot + " ";
    }
  }
  pousser();
  return sortie;
}

// Chaque nouvelle parole prend un numéro ; les événements des anciennes sont ignorés.
let jeton = 0;
// Référence gardée exprès : sans elle, Chrome peut perdre l'événement « fin ».
let enCours: SpeechSynthesisUtterance | null = null;

function direMorceaux(morceaux: string[], debut: number, surMorceau: (i: number) => void, surFin: (ok: boolean) => void) {
  const moi = ++jeton;
  const synth = window.speechSynthesis;
  synth.cancel();
  const voix = choisirVoix();
  if (voix === "refus") {
    useVoix.setState({ erreur: MESSAGE_VOIX_PRIVEE });
    surFin(false);
    return;
  }
  const suivant = (i: number) => {
    if (moi !== jeton) return;
    if (i >= morceaux.length) {
      enCours = null;
      surFin(true);
      return;
    }
    surMorceau(i);
    const u = new SpeechSynthesisUtterance(morceaux[i]);
    u.lang = voix?.lang ?? "fr-FR";
    if (voix) u.voice = voix;
    u.rate = useVoix.getState().prefs.vitesse;
    u.onend = () => suivant(i + 1);
    u.onerror = () => {
      if (moi !== jeton) return;
      enCours = null;
      useVoix.setState({ erreur: "La voix de votre navigateur n'a pas pu lire ce texte." });
      surFin(false);
    };
    enCours = u;
    synth.speak(u);
  };
  suivant(debut);
}

/** Dit une phrase courte (élément survolé, réponse de l'assistant). */
export function dire(texte: string, surFin?: () => void) {
  if (!syntheseDisponible() || !texte.trim()) {
    surFin?.();
    return;
  }
  mettreEnPause(); // une réponse interrompt la lecture sans la perdre
  useVoix.setState({ erreur: "" });
  direMorceaux(decouper(texte), 0, () => {}, () => surFin?.());
}

export function taire() {
  jeton++;
  enCours = null;
  if (syntheseDisponible()) window.speechSynthesis.cancel();
}

export function parleEnCours(): boolean {
  return enCours !== null;
}

/* ----- Lecture de la page ----- */

let blocs: Bloc[] = [];
let morceau = 0;

function lireDepuis(index: number, depuisMorceau = 0) {
  if (index >= blocs.length) {
    arreterLecture();
    return;
  }
  const bloc = blocs[index];
  // La page a pu changer pendant la lecture : on saute ce qui n'y est plus.
  if (!bloc.element.isConnected) {
    lireDepuis(index + 1);
    return;
  }
  useVoix.setState({ lecture: "lecture", position: index, total: blocs.length, erreur: "" });
  marquerBloc(bloc.element);
  morceau = depuisMorceau;
  direMorceaux(
    decouper(bloc.texte),
    depuisMorceau,
    (i) => { morceau = i; },
    (ok) => (ok ? lireDepuis(index + 1) : arreterLecture()),
  );
}

/** Lit la page, ou seulement le texte sélectionné. Renvoie faux s'il n'y a rien à lire. */
export function lirePage(): boolean {
  if (!syntheseDisponible()) return false;
  const racine = racineLecture();
  if (!racine) return false;
  const selection = window.getSelection();
  const texte = selection?.toString().trim() ?? "";
  const ancre = selection?.anchorNode?.parentElement;
  blocs = texte && ancre && racine.contains(ancre) ? [{ element: ancre, texte }] : extraireBlocs(racine);
  if (blocs.length === 0) return false;
  lireDepuis(0);
  return true;
}

// Pause = arrêt + mémoire de la phrase : la pause native ne marche pas sur Android.
export function mettreEnPause() {
  if (useVoix.getState().lecture !== "lecture") return;
  taire();
  useVoix.setState({ lecture: "pause" });
}

export function reprendre(): boolean {
  const { lecture, position } = useVoix.getState();
  if (lecture !== "pause") return false;
  lireDepuis(position, morceau);
  return true;
}

export function arreterLecture() {
  taire();
  blocs = [];
  marquerBloc(null);
  useVoix.setState({ lecture: "arret", position: 0, total: 0 });
}

export function sauter(pas: 1 | -1): boolean {
  const { lecture, position } = useVoix.getState();
  if (lecture === "arret") return false;
  lireDepuis(Math.max(0, position + pas));
  return true;
}

export function changerVitesse(pas: 1 | -1): number {
  const { prefs, lecture, position } = useVoix.getState();
  const i = VITESSES.indexOf(prefs.vitesse) + pas;
  const vitesse = VITESSES[Math.min(VITESSES.length - 1, Math.max(0, i))];
  reglerPreferences({ vitesse });
  if (lecture === "lecture") lireDepuis(position, morceau);
  return vitesse;
}
