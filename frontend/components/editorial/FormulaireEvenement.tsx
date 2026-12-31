"use client";

import { useState } from "react";
import Champ, { PiedFormulaire } from "@/components/editorial/Champ";
import { AMENAGEMENTS, CATEGORIES_EVENEMENT, messageErreur, versChampDate } from "@/lib/editorial";
import { saveEvenement, type Evenement } from "@/services/evenements";

export default function FormulaireEvenement({ evenement, onAnnuler, onEnregistre }: {
  evenement: Evenement | null;
  onAnnuler: () => void;
  onEnregistre: (e: Evenement) => void;
}) {
  const [f, setF] = useState({
    titre: evenement?.titre ?? "",
    description: evenement?.description ?? "",
    categorie: evenement?.categorie ?? "formation",
    debut: evenement ? versChampDate(evenement.debut) : "",
    fin: evenement ? versChampDate(evenement.fin) : "",
    lieu: evenement?.lieu ?? "",
    ville: evenement?.ville ?? "",
    en_ligne: evenement?.en_ligne ?? false,
    gratuit: evenement?.gratuit ?? true,
    organisateur: evenement?.organisateur ?? "",
    lien: evenement?.lien ?? "",
    accessibilite: evenement?.accessibilite ?? [],
  });
  const [erreur, setErreur] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const maj = (c: Partial<typeof f>) => setF({ ...f, ...c });

  const envoyer = async (e: React.FormEvent) => {
    e.preventDefault();
    setErreur("");
    if (f.fin < f.debut) return setErreur("La fin doit être après le début.");
    setEnvoi(true);
    try {
      onEnregistre(await saveEvenement(f, evenement?.id));
    } catch (err) {
      setErreur(messageErreur(err, "Enregistrement impossible. Vérifiez les champs, puis réessayez."));
      setEnvoi(false);
    }
  };

  const case_ = "flex min-h-11 cursor-pointer items-center gap-3 font-semibold text-gray-900";
  return (
    <form onSubmit={envoyer} className="space-y-5">
      <h2 className="text-xl font-black text-gray-900">{evenement ? "Modifier l'événement" : "Nouvel événement"}</h2>
      <Champ label="Titre" obligatoire>
        {(a) => <input {...a} minLength={3} maxLength={200} value={f.titre} onChange={(e) => maj({ titre: e.target.value })} />}
      </Champ>
      <div className="grid gap-5 sm:grid-cols-2">
        <Champ label="Catégorie" obligatoire>
          {(a) => (
            <select {...a} value={f.categorie} onChange={(e) => maj({ categorie: e.target.value })}>
              {Object.entries(CATEGORIES_EVENEMENT).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          )}
        </Champ>
        <Champ label="Organisateur" obligatoire>
          {(a) => <input {...a} minLength={2} maxLength={200} value={f.organisateur} onChange={(e) => maj({ organisateur: e.target.value })} />}
        </Champ>
        <Champ label="Début (heure de Dakar)" obligatoire>
          {(a) => <input {...a} type="datetime-local" value={f.debut} onChange={(e) => maj({ debut: e.target.value, fin: f.fin || e.target.value })} />}
        </Champ>
        <Champ label="Fin (heure de Dakar)" obligatoire>
          {(a) => <input {...a} type="datetime-local" min={f.debut || undefined} value={f.fin} onChange={(e) => maj({ fin: e.target.value })} />}
        </Champ>
        <Champ label="Ville" obligatoire={!f.en_ligne}>
          {(a) => <input {...a} maxLength={100} value={f.ville} onChange={(e) => maj({ ville: e.target.value })} />}
        </Champ>
        <Champ label="Adresse ou salle">
          {(a) => <input {...a} maxLength={300} value={f.lieu} onChange={(e) => maj({ lieu: e.target.value })} />}
        </Champ>
      </div>
      <div className="flex flex-wrap gap-x-8">
        <label className={case_}><input type="checkbox" className="h-5 w-5 accent-emerald-700" checked={f.en_ligne} onChange={(e) => maj({ en_ligne: e.target.checked })} /> Peut être suivi en ligne</label>
        <label className={case_}><input type="checkbox" className="h-5 w-5 accent-emerald-700" checked={f.gratuit} onChange={(e) => maj({ gratuit: e.target.checked })} /> Gratuit</label>
      </div>
      <fieldset>
        <legend className="font-bold text-gray-900">Aménagements prévus</legend>
        <p className="text-sm text-gray-600">Cochez seulement ce qui est confirmé : des personnes se déplaceront en comptant dessus.</p>
        <div className="grid sm:grid-cols-2">
          {Object.entries(AMENAGEMENTS).map(([v, l]) => (
            <label key={v} className={case_}>
              <input
                type="checkbox"
                className="h-5 w-5 accent-emerald-700"
                checked={f.accessibilite.includes(v)}
                onChange={(e) => maj({ accessibilite: e.target.checked ? [...f.accessibilite, v] : f.accessibilite.filter((x) => x !== v) })}
              /> {l}
            </label>
          ))}
        </div>
      </fieldset>
      <Champ label="Description" obligatoire aide="Programme, public visé, contact pour les questions d'accessibilité.">
        {(a) => <textarea {...a} rows={7} minLength={10} maxLength={5000} value={f.description} onChange={(e) => maj({ description: e.target.value })} />}
      </Champ>
      <Champ label="Lien d'inscription ou d'information">
        {(a) => <input {...a} type="url" maxLength={500} placeholder="https://" value={f.lien} onChange={(e) => maj({ lien: e.target.value })} />}
      </Champ>
      <PiedFormulaire erreur={erreur} envoi={envoi} onAnnuler={onAnnuler} />
    </form>
  );
}
