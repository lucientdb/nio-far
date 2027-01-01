import type { Metadata } from "next";
import { BookOpen, Briefcase, CalendarDays, Newspaper, ShieldCheck, WifiOff } from "lucide-react";

export const metadata: Metadata = {
  title: "Hors ligne — Nio Far",
  robots: { index: false },
};

const PAGES_DISPONIBLES = [
  { href: "/services", label: "Services et structures utiles", icon: ShieldCheck },
  { href: "/education", label: "Formations et ressources", icon: BookOpen },
  { href: "/emploi", label: "Offres d'emploi", icon: Briefcase },
  { href: "/agenda", label: "Agenda", icon: CalendarDays },
  { href: "/articles", label: "Articles", icon: Newspaper },
];

export default function HorsLignePage() {
  return (
    <section className="mx-auto max-w-2xl px-6 py-16">
      <WifiOff size={40} className="text-emerald-700" aria-hidden="true" />
      <h1 className="mt-4 text-3xl sm:text-4xl font-black text-gray-900">Cette page demande une connexion</h1>
      <p className="mt-4 text-base leading-relaxed text-gray-700">
        Pour protéger votre vie privée, vos messages, votre profil et les échanges de la communauté ne sont pas
        enregistrés sur cet appareil. Ils reviendront dès que vous aurez du réseau.
      </p>

      <h2 className="mt-10 text-xl font-black text-gray-900">Ce que vous pouvez consulter sans connexion</h2>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {PAGES_DISPONIBLES.map(({ href, label, icon: Icon }) => (
          <li key={href}>
            {/* <a> et non <Link> : sans réseau, la page gardée est chargée directement */}
            <a
              href={href}
              className="flex items-center gap-3 rounded-2xl border-2 border-gray-200 p-4 font-bold text-gray-900 hover:border-emerald-700"
            >
              <Icon size={22} className="text-emerald-700 flex-shrink-0" aria-hidden="true" />
              {label}
            </a>
          </li>
        ))}
      </ul>

      {/* Lien vide : recharge l'adresse demandée au départ */}
      <a
        href=""
        className="mt-8 inline-block rounded-xl bg-emerald-700 px-6 py-3 font-bold text-white hover:bg-emerald-800"
      >
        Réessayer
      </a>
    </section>
  );
}
