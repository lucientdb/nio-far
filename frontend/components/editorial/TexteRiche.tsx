import type { ReactNode } from "react";

/**
 * Affiche un texte avec une mise en forme simple : « ## Titre », « ### Sous-titre »,
 * « - puce », « 1. étape », « > citation », « **gras** » et « [texte](https://…) ».
 * Tout passe par React, sans HTML brut : un texte malveillant reste du texte.
 */
const EN_LIGNE = /\*\*([^*\n]+)\*\*|\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g;

function enLigne(texte: string): ReactNode[] {
  const sortie: ReactNode[] = [];
  let position = 0;
  for (const m of texte.matchAll(EN_LIGNE)) {
    sortie.push(texte.slice(position, m.index));
    sortie.push(
      m[1] ? (
        <strong key={m.index} className="font-bold text-gray-900">{m[1]}</strong>
      ) : (
        <a key={m.index} href={m[3]} target="_blank" rel="noopener noreferrer" className="!inline font-semibold text-emerald-800 underline">
          {m[2]}<span className="sr-only"> (nouvel onglet)</span>
        </a>
      ),
    );
    position = m.index + m[0].length;
  }
  sortie.push(texte.slice(position));
  return sortie;
}

const PUCE = /^[-*]\s+/;
const NUMERO = /^\d+[.)]\s+/;
const CITATION = /^>\s?/;

type Bloc = { type: "h2" | "h3" | "p" | "ul" | "ol" | "quote"; lignes: string[] };

function decouper(texte: string): Bloc[] {
  const blocs: Bloc[] = [];
  let ouvert: Bloc | undefined;
  for (const brute of texte.split(/\r?\n/)) {
    const ligne = brute.trim();
    if (!ligne) { ouvert = undefined; continue; }
    if (/^#{1,3}\s/.test(ligne)) {
      blocs.push({ type: ligne.startsWith("### ") ? "h3" : "h2", lignes: [ligne.replace(/^#+\s+/, "")] });
      ouvert = undefined;
      continue;
    }
    const [type, contenu]: [Bloc["type"], string] =
      PUCE.test(ligne) ? ["ul", ligne.replace(PUCE, "")]
      : NUMERO.test(ligne) ? ["ol", ligne.replace(NUMERO, "")]
      : CITATION.test(ligne) ? ["quote", ligne.replace(CITATION, "")]
      : ["p", ligne];
    if (ouvert && ouvert.type === type) {
      ouvert.lignes.push(contenu);
    } else {
      ouvert = { type, lignes: [contenu] };
      blocs.push(ouvert);
    }
  }
  return blocs;
}

export default function TexteRiche({ texte }: { texte: string }) {
  return (
    <div className="space-y-5 text-lg leading-relaxed text-gray-800 break-words">
      {decouper(texte).map((b, i) => {
        if (b.type === "h2") return <h2 key={i} className="pt-4 text-2xl font-black text-gray-900">{enLigne(b.lignes[0])}</h2>;
        if (b.type === "h3") return <h3 key={i} className="pt-2 text-xl font-bold text-gray-900">{enLigne(b.lignes[0])}</h3>;
        if (b.type === "ul" || b.type === "ol") {
          const Liste = b.type;
          return (
            <Liste key={i} className={`space-y-2 pl-7 ${b.type === "ul" ? "list-disc" : "list-decimal"}`}>
              {b.lignes.map((l, j) => <li key={j}>{enLigne(l)}</li>)}
            </Liste>
          );
        }
        const lignes = b.lignes.flatMap((l, j) => (j ? [<br key={`br${j}`} />, <span key={j}>{enLigne(l)}</span>] : [<span key={j}>{enLigne(l)}</span>]));
        return b.type === "quote"
          ? <blockquote key={i} className="border-l-4 border-emerald-700 pl-5 italic text-gray-700">{lignes}</blockquote>
          : <p key={i}>{lignes}</p>;
      })}
    </div>
  );
}
