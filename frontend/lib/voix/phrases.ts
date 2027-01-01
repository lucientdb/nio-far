/**
 * Phrases dites par le lecteur d'écran là où l'œil s'appuie sur une icône ou la mise en page.
 * Module pur : testé dans e2e/phrases-lecteur.spec.ts.
 *
 * Dans un composant : `data-voix="Le service est situé à Grand Yoff."` remplace le texte affiché
 * à la lecture ; `data-voix=""` le fait taire, quand une phrase voisine dit déjà l'information.
 */

const JOURS: Record<string, string> = { lun: "lundi", mar: "mardi", mer: "mercredi", jeu: "jeudi", ven: "vendredi", sam: "samedi", dim: "dimanche" };
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const JOUR = "(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)";
const HEURE = "(\\d+ heures?(?: \\d+)?)";

const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? "s" : ""}`;
const heure = (h: string, m?: string) => pluriel(Number(h), "heure") + (Number(m) ? ` ${Number(m)}` : "");
const sansPoint = (t: string) => t.trim().replace(/[\s.]+$/, "");

/** « a, b et c » */
export function enumerer(mots: string[]): string {
  const m = mots.map(sansPoint).filter(Boolean);
  return m.length < 2 ? (m[0] ?? "") : `${m.slice(0, -1).join(", ")} et ${m.at(-1)}`;
}

/** Première lettre en minuscule, sauf pour un sigle ou un nom court tout en capitales. */
export function enMinuscule(t: string): string {
  return /^\p{Lu}(\p{Ll}|['’ ])/u.test(t) ? t[0].toLowerCase() + t.slice(1) : t;
}

/** Ajoute un point si la phrase n'en a pas. */
export function ponctuer(t: string): string {
  const s = t.trim();
  return !s || /[.!?…:;]$/.test(s) ? s : `${s}.`;
}

/** Remplace abréviations, heures, dates et symboles par ce qu'une personne dirait. */
export function prononcer(texte: string): string {
  return texte
    .replace(/\s+/g, " ")
    .replace(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/g, (tout, j, m, a) => (MOIS[m - 1] ? `${Number(j) === 1 ? "1er" : Number(j)} ${MOIS[m - 1]} ${a}` : tout))
    .replace(/\b24 ?h(?:eures)? ?\/ ?24\b/gi, "24 heures sur 24")
    .replace(/\b7 ?j(?:ours)? ?\/ ?7\b/gi, "7 jours sur 7")
    .replace(/\b(\d{1,2}):([0-5]\d)\b(?!:)/g, (_, h, m) => heure(h, m))
    .replace(/\b(\d{1,2}) ?h ?([0-5]\d)?(?![\p{L}\d])/giu, (_, h, m) => heure(h, m))
    .replace(new RegExp(`\\b1 (${MOIS.join("|")})`, "g"), "1er $1")
    .replace(/(\d{4}) (\d+ heures?)/g, "$1 à $2")
    .replace(/\b(\d+) ?min\b/gi, (_, n) => pluriel(Number(n), "minute"))
    .replace(/\b(\d+) ?j\b/gi, (_, n) => pluriel(Number(n), "jour"))
    .replace(/(?<!\p{L})(lun|mar|mer|jeu|ven|sam|dim)(?:\.|(?!\p{L}))/giu, (_, j) => JOURS[j.toLowerCase()])
    .replace(new RegExp(`${JOUR} ?[–—-] ?${JOUR}`, "gi"), "du $1 au $2")
    .replace(new RegExp(`${HEURE} ?[–—-] ?${HEURE}`, "g"), "de $1 à $2")
    .replace(/\s*[·•|]\s*/g, ", ")
    .replace(/\s*[→←»«“”"]\s*/g, " ")
    .replace(/ & /g, " et ")
    .replace(/\s+([,.])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

export type Sujet = { nom: string; feminin?: boolean; pluriel?: boolean };

/** « à Dakar », « au Plateau », « aux Almadies » */
function aLieu(lieu: string): string {
  if (/^le\s/i.test(lieu)) return `au ${lieu.slice(3)}`;
  if (/^les\s/i.test(lieu)) return `aux ${lieu.slice(4)}`;
  if (/^la\s/i.test(lieu)) return `à la ${lieu.slice(3)}`;
  return `à ${lieu}`;
}

/** Une phrase complète pour un ou plusieurs lieux. */
export function phraseLieu(sujet: Sujet, lieux: string | string[]): string {
  const liste = (Array.isArray(lieux) ? lieux : [lieux]).map(sansPoint).filter(Boolean);
  if (liste.length === 0) return "";
  const { nom, feminin, pluriel: plusieurs } = sujet;
  const accord = `${feminin ? "e" : ""}${plusieurs ? "s" : ""}`;
  const estSitue = `${nom} ${plusieurs ? "sont" : "est"} situé${accord}`;
  const seTrouve = `${nom} ${plusieurs ? "se trouvent" : "se trouve"}`;
  const premier = liste[0];

  if (liste.length === 1) {
    if (/^(sénégal|tout le sénégal|national|toutes les régions|partout au sénégal)$/i.test(premier)) return `${seTrouve} ${/régions/i.test(premier) ? "dans toutes les régions" : "au Sénégal"}.`;
    if (/^(en ligne|à distance|télétravail)$/i.test(premier)) return `${nom} ${plusieurs ? "sont proposés" : "est proposé"}${feminin && !plusieurs ? "e" : ""} à distance.`;
    if (/^(dans|au|aux|à|en|sur|chez|près|partout)\s/i.test(premier)) return `${seTrouve} ${enMinuscule(premier)}.`;
    if (/^notamment\s/i.test(premier)) return `${estSitue} notamment à ${premier.replace(/^notamment\s+(?:à\s+)?/i, "")}.`;
    if (/^(\d|avenue|av\b|rue|route|boulevard|bd\b|immeuble|villa|km\b|rond-point|bp\b|lot\b)/i.test(premier)) return `L'adresse est : ${premier}.`;
    // « Grand Yoff, Dakar » : du quartier vers la ville
    return `${estSitue} ${premier.split(/\s*,\s*/).map(aLieu).join(", ")}.`;
  }
  return `${estSitue} ${enumerer(liste.map(aLieu))}.`;
}

export function phraseHoraires(sujet: Sujet, horaires: string): string {
  const h = sansPoint(prononcer(horaires));
  if (!h) return "";
  const ouvert = `${sujet.nom} ${sujet.pluriel ? "sont" : "est"} ouvert${sujet.feminin ? "e" : ""}${sujet.pluriel ? "s" : ""}`;
  if (/^(du|de|le|tous|24|7 jours|toute)\b/i.test(h)) return `${ouvert} ${enMinuscule(h)}.`;
  return `Horaires : ${h}.`;
}

/** « 3 commentaires », « aucune vue » */
export function compter(n: number, mot: string, feminin = false): string {
  return n === 0 ? `${feminin ? "aucune" : "aucun"} ${mot}` : pluriel(n, mot);
}

const nombreSeul = (t: string) => (/^\d[\d\s]*$/.test(t.trim()) ? Number(t.replace(/\s/g, "")) : null);

/**
 * Règle générale : le sens porté par l'icône placée devant un texte.
 * Sert partout où le composant n'a pas écrit sa propre phrase.
 */
export function phraseIcone(icone: string, texte: string): string {
  const t = sansPoint(texte);
  if (!t) return "";
  const n = nombreSeul(t);
  if (n !== null) {
    const mots: Record<string, [string, boolean?]> = { eye: ["vue", true], heart: ["mention j'aime", true], "message-square": ["commentaire"], "message-circle": ["commentaire"], "share-2": ["partage"], users: ["participant"] };
    const mot = mots[icone];
    if (mot?.[0] === "mention j'aime") return n === 0 ? "Aucune mention j'aime." : `${n} mention${n > 1 ? "s" : ""} j'aime.`;
    if (mot) return ponctuer(compter(n, mot[0], mot[1]).replace(/^a/, "A"));
    return t;
  }
  // Le texte porte déjà son étiquette : « Disponible à : Dakar »
  if (/\s:/.test(t)) return ponctuer(t);
  if (icone === "map-pin") return /non renseigné/i.test(t) ? ponctuer(t) : phraseLieu({ nom: "Le lieu" }, t).replace(/^Le lieu (?:est situé|se trouve) /, "Situé ");
  if (icone === "phone") return `Numéro de téléphone : ${t}.`;
  if (icone === "mail" && t.includes("@")) return `Adresse e-mail : ${t}.`;
  if (icone === "clock") {
    const p = prononcer(t);
    if (/^du\s|^de\s|^tous les/i.test(p)) return phraseHoraires({ nom: "C'" }, p).replace(/^C' est/, "C'est");
    if (/^(il y a|membre|publié)/i.test(p)) return ponctuer(p);
    if (/^\d+ (minute|heure)/.test(p)) return `Durée : ${p}.`;
    return `Date ou horaire : ${p}.`;
  }
  if (icone === "wallet" || icone === "banknote") return `Tarif ou rémunération : ${enMinuscule(t)}.`;
  return texte;
}
