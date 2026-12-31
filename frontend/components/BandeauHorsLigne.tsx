"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { WifiOff } from "lucide-react";
import { activerHorsLigne, EVENEMENT_DONNEES, type DetailDonnees } from "@/lib/horsLigne";

function suivreConnexion(rappel: () => void) {
  window.addEventListener("online", rappel);
  window.addEventListener("offline", rappel);
  return () => {
    window.removeEventListener("online", rappel);
    window.removeEventListener("offline", rappel);
  };
}

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

/** Prévient, à l'écran et aux lecteurs d'écran, quand la page montre des informations enregistrées. */
export default function BandeauHorsLigne() {
  const enLigne = useSyncExternalStore(suivreConnexion, () => navigator.onLine, () => true);
  const pathname = usePathname();
  // Dates d'enregistrement par lecture, pour la page affichée seulement
  const [lectures, setLectures] = useState<{ page: string; dates: Record<string, string | null> }>({
    page: "",
    dates: {},
  });

  useEffect(() => {
    const surDonnees = (e: Event) => {
      const { url, date } = (e as CustomEvent<DetailDonnees>).detail;
      const page = window.location.pathname;
      setLectures((avant) => ({ page, dates: { ...(avant.page === page ? avant.dates : {}), [url]: date } }));
    };
    window.addEventListener(EVENEMENT_DONNEES, surDonnees);

    if (document.readyState === "complete") activerHorsLigne();
    else window.addEventListener("load", activerHorsLigne, { once: true });

    return () => {
      window.removeEventListener(EVENEMENT_DONNEES, surDonnees);
      window.removeEventListener("load", activerHorsLigne);
    };
  }, []);

  const dates = lectures.page === pathname ? Object.values(lectures.dates).filter((d) => d !== null) : [];
  const enregistreLe = dates.sort()[0] ?? null; // la plus ancienne
  const visible = !enLigne || enregistreLe !== null;

  // La zone role="status" reste toujours présente : sinon son apparition n'est pas annoncée
  return (
    <div role="status">
      {visible && (
        <div className="bg-amber-100 border-b-2 border-amber-300 text-amber-950">
          <p className="max-w-7xl mx-auto px-6 py-2.5 flex items-start gap-2.5 text-sm font-semibold">
            <WifiOff size={18} className="flex-shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              {enLigne ? "Connexion difficile." : "Vous êtes hors ligne."}
              {enregistreLe && ` Informations enregistrées le ${formatDate(enregistreLe)}.`}
              {!enLigne && " Le forum, les médias, les témoignages, les messages et les envois demandent une connexion."}
              {enLigne && (
                <a href="" className="ml-2 underline font-bold">
                  Actualiser
                </a>
              )}
            </span>
          </p>
        </div>
      )}
    </div>
  );
}
