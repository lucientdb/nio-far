import { useEffect } from "react";

/** Lit une fois, à l'arrivée sur la page, un paramètre de l'adresse (ex. ?q=...). */
export function useParametreUrl(nom: string, appliquer: (valeur: string) => void) {
  useEffect(() => {
    const valeur = new URLSearchParams(window.location.search).get(nom);
    if (valeur) appliquer(valeur);
    // Seule la valeur présente à l'arrivée compte : ensuite, la page garde la main.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
