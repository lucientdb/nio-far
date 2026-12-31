import Link from "next/link";

export type LegalSection = { titre: string; contenu: React.ReactNode };

export default function LegalPage({
  titre,
  miseAJour,
  intro,
  sections,
}: {
  titre: string;
  miseAJour: string;
  intro: React.ReactNode;
  sections: LegalSection[];
}) {
  return (
    <article className="mx-auto max-w-3xl px-6 py-12">
      <h1 className="text-3xl sm:text-4xl font-black text-gray-900">{titre}</h1>
      <p className="mt-2 text-sm font-semibold text-gray-500">Dernière mise à jour : {miseAJour}</p>
      <div className="mt-6 text-base leading-relaxed text-gray-700">{intro}</div>

      <nav aria-label="Sommaire" className="mt-8 rounded-2xl border-2 border-gray-200 bg-gray-50 p-5">
        <p className="text-sm font-black uppercase tracking-wide text-gray-500 mb-2">Sommaire</p>
        <ol className="list-decimal pl-5 space-y-1 text-sm font-semibold">
          {sections.map((s, i) => (
            <li key={s.titre}>
              <a href={`#s${i + 1}`} className="text-emerald-700 hover:underline">{s.titre}</a>
            </li>
          ))}
        </ol>
      </nav>

      {sections.map((s, i) => (
        <section key={s.titre} id={`s${i + 1}`} className="mt-10 scroll-mt-24">
          <h2 className="text-xl font-black text-gray-900">{i + 1}. {s.titre}</h2>
          <div className="mt-3 space-y-3 text-base leading-relaxed text-gray-700 [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:space-y-1">
            {s.contenu}
          </div>
        </section>
      ))}

      <p className="mt-12 text-sm text-gray-500">
        Voir aussi : <Link href="/conditions" className="text-emerald-700 underline">Conditions d&apos;utilisation</Link>
        {" · "}
        <Link href="/confidentialite" className="text-emerald-700 underline">Politique de confidentialité</Link>
      </p>
    </article>
  );
}
