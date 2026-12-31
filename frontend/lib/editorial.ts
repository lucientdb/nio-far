/** Libellés et formats communs à l'agenda, aux articles et à la recherche. */

export type Statut = "en_attente" | "publie" | "refuse";

export const STATUTS: Record<Statut, { label: string; classe: string }> = {
  en_attente: { label: "En attente de validation", classe: "bg-amber-100 text-amber-900" },
  publie: { label: "Publié", classe: "bg-emerald-100 text-emerald-900" },
  refuse: { label: "Refusé", classe: "bg-red-100 text-red-900" },
};

export const CATEGORIES_EVENEMENT: Record<string, string> = {
  formation: "Formation",
  conference: "Conférence",
  atelier: "Atelier",
  rencontre: "Rencontre",
  sport: "Sport",
  culture: "Culture",
  sante: "Santé",
  emploi: "Emploi",
};

export const AMENAGEMENTS: Record<string, string> = {
  fauteuil: "Accès en fauteuil roulant",
  lsf: "Interprète en langue des signes",
  sous_titres: "Sous-titrage",
  braille: "Documents en braille ou gros caractères",
  audiodescription: "Audiodescription",
  accompagnement: "Accompagnement sur place",
};

export const CATEGORIES_ARTICLE: Record<string, string> = {
  actualite: "Actualité",
  droits: "Droits",
  sante: "Santé",
  education: "Éducation",
  emploi: "Emploi",
  technologie: "Technologie",
  culture: "Culture et sport",
};

// Les horaires sont toujours ceux du Sénégal, même lus depuis l'étranger.
const FUSEAU = "Africa/Dakar";

export function formatDate(iso: string, options: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric" }) {
  return new Intl.DateTimeFormat("fr-FR", { timeZone: FUSEAU, ...options }).format(new Date(iso));
}

export function formatHeure(iso: string) {
  return formatDate(iso, { hour: "2-digit", minute: "2-digit" }).replace(":", "\u00a0h\u00a0");
}

/** Clé AAAA-MM-JJ du jour, à Dakar. */
export function cleJour(date: Date | string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: FUSEAU }).format(new Date(date));
}

const LONG: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long", year: "numeric" };

export function formatPeriode(debut: string, fin: string) {
  if (cleJour(debut) === cleJour(fin)) {
    const heures = debut === fin ? `à ${formatHeure(debut)}` : `de ${formatHeure(debut)} à ${formatHeure(fin)}`;
    return `${formatDate(debut, LONG)}, ${heures}`;
  }
  return `Du ${formatDate(debut, LONG)}, ${formatHeure(debut)}, au ${formatDate(fin, LONG)}, ${formatHeure(fin)}`;
}

/** Valeur d'un champ datetime-local (heure de Dakar, soit UTC). */
export function versChampDate(iso: string) {
  return new Date(iso).toISOString().slice(0, 16);
}

export function dureeLecture(texte: string) {
  return Math.max(1, Math.round(texte.split(/\s+/).length / 200));
}

/** Message d'erreur lisible à partir d'une réponse de l'API (texte ou liste de Pydantic). */
export function messageErreur(erreur: unknown, defaut: string): string {
  const detail = (erreur as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    const propre = detail.find((d) => typeof d?.msg === "string" && d.msg.startsWith("Value error, "));
    if (propre) return propre.msg.replace("Value error, ", "");
  }
  return defaut;
}
