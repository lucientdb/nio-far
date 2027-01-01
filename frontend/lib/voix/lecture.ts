import { enumerer, phraseIcone, ponctuer } from "./phrases";

/** Transforme la page affichée en passages lisibles à voix haute. */

export type Bloc = { element: HTMLElement; texte: string };

const IGNORES = "script,style,noscript,svg,iframe,video,audio,input,textarea,select,[aria-hidden='true'],[data-voix-ignorer]";

function visible(el: Element): boolean {
  const s = getComputedStyle(el);
  return s.display !== "none" && s.visibility !== "hidden";
}

const nettoyer = (t: string) => t.replace(/\s+/g, " ").trim();

function estLettre(c: string) {
  return /[\p{L}\p{N}]/u.test(c);
}

const INTERACTIF = "a[href],button,[role='button'],summary";

/** Nom de l'icône Lucide placée en tête d'un texte (« map-pin », « clock »…). */
function iconeDeTete(el: Element): string | null {
  const premier = Array.from(el.childNodes).find((n) => n.nodeType !== Node.TEXT_NODE || n.textContent?.trim());
  if (!(premier instanceof SVGElement) || !premier.classList.contains("lucide")) return null;
  // Deux noms possibles quand l'icône a été renommée : le dernier est le nom officiel
  return Array.from(premier.classList).filter((c) => c.startsWith("lucide-")).at(-1)?.slice(7) ?? null;
}

/** Texte d'un élément, avec les phrases prévues, les libellés accessibles et les textes d'images. */
function texteDe(noeud: Node): string {
  if (noeud.nodeType === Node.TEXT_NODE) return noeud.textContent ?? "";
  if (!(noeud instanceof Element) || noeud.matches(IGNORES) || !visible(noeud)) return "";
  const phrase = noeud.getAttribute("data-voix");
  if (phrase !== null) return ` ${phrase} `;
  const libelle = noeud.getAttribute("aria-label");
  if (libelle) return ` ${libelle} `;
  if (noeud instanceof HTMLImageElement) return noeud.alt ? ` Image : ${noeud.alt}. ` : "";
  const contenu = Array.from(noeud.childNodes).map(texteDe).join("");
  const icone = noeud.matches("h1,h2,h3,h4,h5,h6") ? null : iconeDeTete(noeud);
  if (icone && (!noeud.matches(INTERACTIF) || /^(tel|mailto):/.test(noeud.getAttribute("href") ?? ""))) return ` ${phraseIcone(icone, nettoyer(contenu))} `;
  return getComputedStyle(noeud).display === "inline" ? contenu : ` ${contenu} `;
}

function estEnLigne(el: Element): boolean {
  return getComputedStyle(el).display.startsWith("inline");
}

/** Vrai si l'élément ne contient aucun bloc : il se lit d'un seul tenant. */
function estFeuille(el: Element): boolean {
  // Un aria-label sur un conteneur (section, liste…) le nomme : il ne remplace pas son contenu.
  if (el.matches("[data-voix],p,h1,h2,h3,h4,h5,h6,button,a,summary,[role='img'],[role='switch']")) return true;
  return Array.from(el.children).every((c) => c.matches(IGNORES) || (!c.matches("button,[role='button']") && estEnLigne(c) && estFeuille(c)));
}

/** Un groupe de boutons (filtres, catégories) se résume en une phrase au lieu d'être égrené. */
function resumerGroupe(el: Element): string | null {
  const nom = el.getAttribute("aria-label");
  const boutons = Array.from(el.children);
  const nomme = nom && el.getAttribute("role") === "group";
  if (boutons.length < (nomme ? 2 : 3) || !boutons.every((b) => b.matches("button"))) return null;
  const choisis = boutons.filter((b) => b.getAttribute("aria-pressed") === "true").map((b) => nettoyer(texteDe(b)));
  return `${nomme ? `${nom}. ` : ""}Choix possibles : ${enumerer(boutons.map((b) => nettoyer(texteDe(b))))}.${choisis.length ? ` Choix actuel : ${enumerer(choisis)}.` : ""}`;
}

/** Une fenêtre ouverte se lit seule ; sinon, le contenu de la page. */
export function racineLecture(): HTMLElement | null {
  const fenetres = Array.from(document.querySelectorAll<HTMLElement>("[role='dialog'][aria-modal='true']")).filter((f) => f.getClientRects().length > 0);
  return fenetres.at(-1) ?? document.getElementById("main-content");
}

/** Une étiquette seule (« Ville ») ne dit pas qu'il y a quelque chose à remplir. */
function natureChamp(el: Element): string {
  const champ = el.closest("label")?.control;
  if (!champ) return "";
  if (champ instanceof HTMLSelectElement) return "Liste de choix : ";
  if (champ instanceof HTMLInputElement && /^(checkbox|radio)$/.test(champ.type)) return champ.checked ? "Case cochée : " : "Case à cocher : ";
  return "Champ à remplir : ";
}

export function extraireBlocs(racine: HTMLElement): Bloc[] {
  const blocs: Bloc[] = [];
  const ajouter = (element: HTMLElement, brut: string) => {
    const texte = nettoyer(brut);
    if (!Array.from(texte).some(estLettre)) return;
    // Une phrase prévue se suffit ; sinon on dit ce qui est actionnable.
    const nature = element.hasAttribute("data-voix") ? "" : element.matches("button") ? "Bouton : " : element.matches("a[href]") ? "Lien : " : natureChamp(element);
    blocs.push({ element, texte: nature + texte.replace(/\s*\(nouvel onglet\)/, "") });
  };
  const visiter = (el: HTMLElement) => {
    if (el.matches(IGNORES) || !visible(el)) return;
    const resume = resumerGroupe(el);
    if (resume) {
      ajouter(el, resume);
      return;
    }
    if (el instanceof HTMLImageElement || estFeuille(el)) {
      ajouter(el, texteDe(el));
      return;
    }
    for (const enfant of Array.from(el.childNodes)) {
      if (enfant.nodeType === Node.TEXT_NODE) ajouter(el, enfant.textContent ?? "");
      else if (enfant instanceof HTMLElement) visiter(enfant);
    }
  };
  visiter(racine);
  return blocs;
}

/** Surligne le passage lu et l'amène à l'écran. */
export function marquerBloc(element: HTMLElement | null) {
  document.querySelectorAll("[data-lecture-en-cours]").forEach((e) => e.removeAttribute("data-lecture-en-cours"));
  if (!element) return;
  element.setAttribute("data-lecture-en-cours", "");
  const doux = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  element.scrollIntoView({ block: "center", behavior: doux ? "smooth" : "auto" });
}

/* ----- Élément isolé (focus clavier, survol) ----- */

type Champ = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

export function estChamp(el: Element | null): el is Champ {
  return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement;
}

export function nomAccessible(el: Element): string {
  const phrase = el.getAttribute("data-voix");
  if (phrase) return nettoyer(phrase);
  const refs = el.getAttribute("aria-labelledby");
  if (refs) {
    const t = nettoyer(refs.split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? "").join(" "));
    if (t) return t;
  }
  const libelle = el.getAttribute("aria-label");
  if (libelle) return nettoyer(libelle);
  if (estChamp(el)) {
    const label = Array.from(el.labels ?? []).map((l) => texteDe(l)).join(" ");
    const indice = "placeholder" in el ? el.placeholder : "";
    const bouton = el instanceof HTMLInputElement && /^(submit|button|reset)$/.test(el.type) ? el.value : "";
    return nettoyer(label || bouton || indice || el.title || "");
  }
  return nettoyer(texteDe(el)) || el.getAttribute("title") || "";
}

function roleParle(el: Element): string {
  const role = el.getAttribute("role");
  if (role === "switch") return "interrupteur";
  if (role === "tab") return "onglet";
  if (role === "checkbox") return "case à cocher";
  if (el.matches("a[href]")) return "lien";
  if (el.matches("button,[role='button'],input[type='submit'],input[type='button']")) return "bouton";
  if (el instanceof HTMLSelectElement) return "liste de choix";
  if (el instanceof HTMLTextAreaElement) return "zone de texte";
  if (el instanceof HTMLInputElement) {
    if (el.type === "checkbox") return "case à cocher";
    if (el.type === "radio") return "bouton radio";
    if (el.type === "password") return "champ mot de passe";
    if (el.type === "file") return "choix de fichier";
    return "champ de saisie";
  }
  if (/^H[1-6]$/.test(el.tagName)) return `titre de niveau ${el.tagName[1]}`;
  return "";
}

/** Ce que dit le lecteur d'écran. Le contenu saisi n'est jamais prononcé, seulement « rempli ». */
export function decrire(el: Element): string {
  // Fiche entièrement cliquable : on la raconte, le titre seul ne suffit pas pour choisir.
  const carte = el.matches("a[href]") ? el.closest<HTMLElement>("[data-voix-carte]") : null;
  if (carte) return `${extraireBlocs(carte).map((b) => ponctuer(b.texte.replace(/^Lien : /, ""))).join(" ")} Lien.`;
  const etats: string[] = [];
  const nom = nomAccessible(el);
  const role = roleParle(el);
  const coche = el.getAttribute("aria-checked");
  if (coche) etats.push(coche === "true" ? "activé" : "désactivé");
  if (el.getAttribute("aria-pressed") === "true") etats.push("sélectionné");
  const ouvert = el.getAttribute("aria-expanded");
  if (ouvert) etats.push(ouvert === "true" ? "ouvert" : "fermé");
  if (el.getAttribute("aria-current") === "page") etats.push("page actuelle");
  if (el instanceof HTMLInputElement && /^(checkbox|radio)$/.test(el.type)) etats.push(el.checked ? "coché" : "non coché");
  else if (el instanceof HTMLSelectElement) etats.push(el.selectedOptions[0]?.text ?? "");
  else if (estChamp(el) && el.value && role.startsWith("champ")) etats.push("rempli");
  if (estChamp(el) && el.required) etats.push("obligatoire");
  if (el.matches(":disabled")) etats.push("indisponible");
  if (!nom && !role) return "";
  const dit = nom.replace(/\s*\(nouvel onglet\)/, ", nouvel onglet").replace(/\.$/, role ? "" : ".");
  return [dit || "sans nom", role, ...etats].filter(Boolean).join(", ");
}

/** L'élément utile sous la souris ou le doigt. */
export function cibleLisible(depart: Element): Element | null {
  const interactif = depart.closest("a[href],button,[role='button'],[role='switch'],input,select,textarea,summary");
  if (interactif) return interactif;
  const phrase = depart.closest("[data-voix]");
  if (phrase) return phrase.getAttribute("data-voix") ? phrase : null;
  const bloc = depart.closest("h1,h2,h3,h4,h5,h6,p,li,dt,dd,td,th,label,blockquote,figcaption,img");
  if (bloc) return bloc;
  const texteDirect = Array.from(depart.childNodes).some((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim());
  if (!texteDirect) return null;
  // Le texte seul perdrait le sens de l'icône posée juste avant lui
  return depart.parentElement && iconeDeTete(depart.parentElement) ? depart.parentElement : depart;
}
