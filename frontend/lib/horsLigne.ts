/** En-tête ajouté par le service worker (public/sw.js) aux données relues sur l'appareil. */
export const EN_TETE_ENREGISTRE = "x-niofar-enregistre";
/** Événement émis à chaque lecture ; date = date d'enregistrement, ou null si la donnée vient du réseau. */
export const EVENEMENT_DONNEES = "niofar-donnees";

export type DetailDonnees = { url: string; date: string | null };

export function signalerDonnees(url: string, date: string | null): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<DetailDonnees>(EVENEMENT_DONNEES, { detail: { url, date } }));
}

type ConnexionReseau = { saveData?: boolean };

/** Installe le service worker, puis prépare la version hors ligne sans gêner le chargement de la page. */
export async function activerHorsLigne(): Promise<void> {
  if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
  try {
    await navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" });
    // Économiseur de données actif : seules les pages ouvertes sont gardées
    const connexion = (navigator as Navigator & { connection?: ConnexionReseau }).connection;
    if (connexion?.saveData || !navigator.onLine) return;
    const { active } = await navigator.serviceWorker.ready;
    active?.postMessage({ type: "SYNCHRONISER" });
  } catch (e) {
    console.debug("Version hors ligne indisponible", e);
  }
}
