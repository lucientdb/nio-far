"use client";

import { useState } from "react";
import Champ, { PiedFormulaire } from "@/components/editorial/Champ";
import TexteRiche from "@/components/editorial/TexteRiche";
import { CATEGORIES_ARTICLE, messageErreur } from "@/lib/editorial";
import { saveArticle, uploadImageArticle, type Article } from "@/services/articles";

export default function FormulaireArticle({ article, onAnnuler, onEnregistre }: {
  article: Article | null;
  onAnnuler: () => void;
  onEnregistre: (a: Article) => void;
}) {
  const [f, setF] = useState({
    titre: article?.titre ?? "",
    resume: article?.resume ?? "",
    contenu: article?.contenu ?? "",
    categorie: article?.categorie ?? "actualite",
    image_url: article?.image_url ?? "",
    image_alt: article?.image_alt ?? "",
  });
  const [apercu, setApercu] = useState(false);
  const [erreur, setErreur] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const [envoiImage, setEnvoiImage] = useState(false);
  const maj = (c: Partial<typeof f>) => setF((avant) => ({ ...avant, ...c }));

  const choisirImage = async (fichier?: File) => {
    if (!fichier) return;
    setErreur("");
    if (fichier.size > 5 * 1024 * 1024) return setErreur("L'image dépasse 5 Mo. Choisissez-en une plus légère.");
    setEnvoiImage(true);
    try {
      maj({ image_url: await uploadImageArticle(fichier) });
    } catch (err) {
      setErreur(messageErreur(err, "L'image n'a pas pu être envoyée. Réessayez."));
    } finally {
      setEnvoiImage(false);
    }
  };

  const envoyer = async (e: React.FormEvent) => {
    e.preventDefault();
    setErreur("");
    setEnvoi(true);
    try {
      onEnregistre(await saveArticle(f, article?.id));
    } catch (err) {
      setErreur(messageErreur(err, "Enregistrement impossible. Vérifiez les champs, puis réessayez."));
      setEnvoi(false);
    }
  };

  return (
    <form onSubmit={envoyer} className="space-y-5">
      <h2 className="text-xl font-black text-gray-900">{article ? "Modifier l'article" : "Nouvel article"}</h2>
      <Champ label="Titre" obligatoire>
        {(a) => <input {...a} minLength={3} maxLength={200} value={f.titre} onChange={(e) => maj({ titre: e.target.value })} />}
      </Champ>
      <Champ label="Catégorie" obligatoire>
        {(a) => (
          <select {...a} value={f.categorie} onChange={(e) => maj({ categorie: e.target.value })}>
            {Object.entries(CATEGORIES_ARTICLE).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        )}
      </Champ>
      <Champ label="Résumé" obligatoire aide="Une ou deux phrases, affichées dans la liste des articles.">
        {(a) => <textarea {...a} rows={3} minLength={10} maxLength={400} value={f.resume} onChange={(e) => maj({ resume: e.target.value })} />}
      </Champ>

      <Champ label="Image" aide="JPEG, PNG, WEBP ou GIF, 5 Mo maximum.">
        {(a) => <input {...a} type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={envoiImage} onChange={(e) => choisirImage(e.target.files?.[0])} />}
      </Champ>
      {envoiImage && <p role="status" className="font-semibold text-gray-700">Envoi de l&apos;image…</p>}
      {f.image_url && (
        <div className="space-y-3 rounded-xl bg-gray-50 p-4">
          <img src={f.image_url} alt="Image choisie" className="max-h-48 rounded-lg" />
          <Champ label="Description de l'image" obligatoire aide="Elle est lue aux personnes qui ne voient pas l'image.">
            {(a) => <input {...a} maxLength={300} value={f.image_alt} onChange={(e) => maj({ image_alt: e.target.value })} />}
          </Champ>
          <button type="button" onClick={() => maj({ image_url: "", image_alt: "" })} className="font-bold text-red-700 underline">Retirer l&apos;image</button>
        </div>
      )}

      <Champ label="Texte de l'article" obligatoire aide="Mise en forme : « ## Titre » pour un intertitre, « - » pour une liste, « **gras** », « [texte](https://…) » pour un lien.">
        {(a) => <textarea {...a} rows={16} minLength={50} maxLength={50000} value={f.contenu} onChange={(e) => maj({ contenu: e.target.value })} />}
      </Champ>
      <button type="button" aria-expanded={apercu} onClick={() => setApercu(!apercu)} className="font-bold text-emerald-800 underline">
        {apercu ? "Masquer l'aperçu" : "Voir l'aperçu"}
      </button>
      {apercu && <div className="rounded-xl border-2 border-gray-200 p-5"><TexteRiche texte={f.contenu} /></div>}
      <PiedFormulaire erreur={erreur} envoi={envoi || envoiImage} onAnnuler={onAnnuler} />
    </form>
  );
}
