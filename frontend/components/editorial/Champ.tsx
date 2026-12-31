"use client";

import { useId, type ReactNode } from "react";

export const classeChamp = "w-full rounded-xl border-2 border-gray-300 bg-white px-4 py-2.5 text-base text-gray-900 focus:border-emerald-700";

type Attributs = { id: string; "aria-describedby"?: string; required?: boolean; className: string };

/** Champ dont le libellé et l'aide sont reliés à la saisie, pour les lecteurs d'écran. */
export default function Champ({ label, aide, obligatoire, children }: {
  label: string;
  aide?: string;
  obligatoire?: boolean;
  children: (attributs: Attributs) => ReactNode;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block font-bold text-gray-900">
        {label}{!obligatoire && <span className="font-normal text-gray-600"> (facultatif)</span>}
      </label>
      {aide && <p id={`${id}-aide`} className="mb-1.5 text-sm text-gray-600">{aide}</p>}
      {children({ id, "aria-describedby": aide ? `${id}-aide` : undefined, required: obligatoire, className: classeChamp })}
    </div>
  );
}

export function PiedFormulaire({ erreur, envoi, onAnnuler }: { erreur: string; envoi: boolean; onAnnuler: () => void }) {
  return (
    <>
      <div role="alert">{erreur && <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 font-semibold text-red-900">{erreur}</p>}</div>
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={envoi} className="rounded-xl bg-emerald-700 px-6 py-2.5 font-bold text-white hover:bg-emerald-800 disabled:opacity-60">
          {envoi ? "Enregistrement…" : "Enregistrer"}
        </button>
        <button type="button" onClick={onAnnuler} className="rounded-xl border-2 border-gray-300 px-6 py-2.5 font-bold text-gray-800 hover:border-gray-500">Annuler</button>
      </div>
    </>
  );
}
