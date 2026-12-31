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

/** Texte d'un élément, avec les libellés accessibles et les textes d'images. */
function texteDe(noeud: Node): string {
  if (noeud.nodeType === Node.TEXT_NODE) return noeud.textContent ?? "";
  if (!(noeud instanceof Element) || noeud.matches(IGNORES) || !visible(noeud)) return "";
  const libelle = noeud.getAttribute("aria-label");
  if (libelle) return ` ${libelle} `;
  if (noeud instanceof HTMLImageElement) return noeud.alt ? ` Image : ${noeud.alt}. ` : "";
  const contenu = Array.from(noeud.childNodes).map(texteDe).join("");
  return getComputedStyle(noeud).display === "inline" ? contenu : ` ${contenu} `;
}

function estEnLigne(el: Element): boolean {
  return getComputedStyle(el).display.startsWith("inline");
}

/** Vrai si l'élément ne contient aucun bloc : il se lit d'un seul tenant. */
function estFeuille(el: Element): boolean {
  if (el.matches("p,h1,h2,h3,h4,h5,h6,button,a,summary,[aria-label]")) return true;
  return Array.from(el.children).every((c) => c.matches(IGNORES) || (estEnLigne(c) && estFeuille(c)));
}

export function extraireBlocs(racine: HTMLElement): Bloc[] {
  const blocs: Bloc[] = [];
  const ajouter = (element: HTMLElement, brut: string) => {
    const texte = nettoyer(brut);
    if (!Array.from(texte).some(estLettre)) return;
    blocs.push({ element, texte: element.matches("button") ? `Bouton : ${texte}` : texte });
  };
  const visiter = (el: HTMLElement) => {
    if (el.matches(IGNORES) || !visible(el)) return;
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
  const etats: string[] = [];
  const nom = nomAccessible(el);
  const role = roleParle(el);
  const coche = el.getAttribute("aria-checked");
  if (coche) etats.push(coche === "true" ? "activé" : "désactivé");
  const ouvert = el.getAttribute("aria-expanded");
  if (ouvert) etats.push(ouvert === "true" ? "ouvert" : "fermé");
  if (el.getAttribute("aria-current") === "page") etats.push("page actuelle");
  if (el instanceof HTMLInputElement && /^(checkbox|radio)$/.test(el.type)) etats.push(el.checked ? "coché" : "non coché");
  else if (el instanceof HTMLSelectElement) etats.push(el.selectedOptions[0]?.text ?? "");
  else if (estChamp(el) && el.value && role.startsWith("champ")) etats.push("rempli");
  if (estChamp(el) && el.required) etats.push("obligatoire");
  if (el.matches(":disabled")) etats.push("indisponible");
  if (!nom && !role) return "";
  return [nom || "sans nom", role, ...etats].filter(Boolean).join(", ");
}

/** L'élément utile sous la souris ou le doigt. */
export function cibleLisible(depart: Element): Element | null {
  const interactif = depart.closest("a[href],button,[role='button'],[role='switch'],input,select,textarea,summary");
  if (interactif) return interactif;
  const bloc = depart.closest("h1,h2,h3,h4,h5,h6,p,li,dt,dd,td,th,label,blockquote,figcaption,img");
  if (bloc) return bloc;
  const texteDirect = Array.from(depart.childNodes).some((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim());
  return texteDirect ? depart : null;
}
