import { demandeConfirmation, normaliser } from "./commandes";
import { estChamp, nomAccessible } from "./lecture";

/** Actions de l'assistant vocal sur la page affichée. */

type ChampTexte = HTMLInputElement | HTMLTextAreaElement;

function affiche(el: Element): boolean {
  return el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden";
}

function estChampTexte(el: Element | null): el is ChampTexte {
  if (el instanceof HTMLTextAreaElement) return !el.readOnly && !el.disabled;
  return el instanceof HTMLInputElement && /^(text|search|email|tel|url|number)$/.test(el.type) && !el.readOnly && !el.disabled;
}

/** Remplit un champ contrôlé par React comme si l'utilisateur tapait. */
export function remplir(champ: ChampTexte, valeur: string) {
  const proto = champ instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(champ, valeur);
  champ.dispatchEvent(new Event("input", { bubbles: true }));
}

function champRecherche(): HTMLInputElement | null {
  const champs = Array.from(document.querySelectorAll<HTMLInputElement>("#main-content input"));
  return champs.find((c) =>
    estChampTexte(c) && affiche(c) &&
    (c.type === "search" || normaliser(`${c.getAttribute("aria-label") ?? ""} ${c.placeholder}`).startsWith("recherche"))) ?? null;
}

/** Attend le champ de recherche : la page visée peut encore charger ses données. */
export async function attendreRecherche(chemin: string, delai = 10000): Promise<HTMLInputElement | null> {
  const fin = Date.now() + delai;
  for (;;) {
    const champ = window.location.pathname === chemin ? champRecherche() : null;
    if (champ || Date.now() > fin) return champ;
    await new Promise((r) => setTimeout(r, 150));
  }
}

/** Élément cliquable ou champ dont le nom correspond le mieux à ce qui a été dit. */
export function trouverElement(cible: string): HTMLElement | null {
  const voulu = normaliser(cible);
  if (!voulu) return null;
  // Une fenêtre ouverte passe avant le reste de la page.
  const fenetres = Array.from(document.querySelectorAll("[role='dialog'][aria-modal='true']")).filter(affiche);
  const racine: ParentNode = fenetres.at(-1) ?? document;
  let meilleur: HTMLElement | null = null;
  let score = 0;
  for (const el of racine.querySelectorAll<HTMLElement>("a[href],button,[role='button'],summary,input,textarea,select")) {
    if (el.closest("[data-voix-ignorer]") || !affiche(el) || el.matches(":disabled")) continue;
    const nom = normaliser(nomAccessible(el));
    if (!nom) continue;
    const s = nom === voulu ? 3 : nom.startsWith(`${voulu} `) ? 2 : ` ${nom} `.includes(` ${voulu} `) ? 1 : 0;
    if (s > score) {
      score = s;
      meilleur = el;
    }
  }
  return meilleur;
}

/** Un champ reçoit le curseur ; un bouton ou un lien est actionné. */
export function actionner(el: HTMLElement) {
  if (estChamp(el) && !(el instanceof HTMLInputElement && /^(checkbox|radio|submit|button)$/.test(el.type))) {
    el.focus();
    el.scrollIntoView({ block: "center" });
  } else {
    el.click();
  }
}

export function estSensible(el: HTMLElement): boolean {
  if (el.matches("a[href]")) return false; // un lien ne fait que changer de page
  if (estChamp(el) && !(el instanceof HTMLInputElement && el.type === "submit")) return false;
  const envoi = (el instanceof HTMLButtonElement || el instanceof HTMLInputElement) && el.type === "submit" && el.form !== null;
  return envoi || demandeConfirmation(nomAccessible(el));
}

/** Ajoute le texte dicté au champ ; faux si le champ n'accepte pas la dictée (mot de passe…). */
export function dicterDans(el: Element | null, texte: string): boolean {
  if (!el?.isConnected || !estChampTexte(el)) return false;
  remplir(el, el.value.trim() ? `${el.value.trimEnd()} ${texte}` : texte);
  return true;
}
