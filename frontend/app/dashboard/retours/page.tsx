"use client";

import { useEffect, useState } from "react";
import AuthGuard from "@/components/AuthGuard";
import api from "@/lib/api";
import { Star, MessageSquareHeart, Download } from "lucide-react";

type Retour = {
  id: number;
  nom: string | null;
  contact: string | null;
  profil: string;
  profil_label: string;
  note: number;
  points_positifs: string | null;
  difficultes: string | null;
  suggestions: string | null;
  cree_le: string | null;
};

type Data = { total: number; moyenne: number | null; retours: Retour[] };

function toCsv(rows: Retour[]): string {
  const cols: (keyof Retour)[] = ["cree_le", "nom", "contact", "profil_label", "note", "points_positifs", "difficultes", "suggestions"];
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  return [cols.join(";"), ...rows.map((r) => cols.map((c) => esc(r[c])).join(";"))].join("\n");
}

function RetoursContent() {
  const [data, setData] = useState<Data | null>(null);
  const [erreur, setErreur] = useState("");

  useEffect(() => {
    api.get<Data>("/api/retours/")
      .then(({ data }) => setData(data))
      .catch(() => setErreur("Impossible de charger les retours."));
  }, []);

  const exporter = () => {
    if (!data) return;
    const blob = new Blob(["\uFEFF" + toCsv(data.retours)], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "retours-nio-far.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900">
          <MessageSquareHeart className="h-7 w-7 text-emerald-600" aria-hidden="true" /> Retours des testeurs
        </h1>
        {data && data.total > 0 && (
          <button onClick={exporter} className="flex items-center gap-2 rounded-xl border-2 border-emerald-700 px-4 py-2 font-semibold text-emerald-800 hover:bg-emerald-50">
            <Download className="h-4 w-4" aria-hidden="true" /> Exporter (CSV)
          </button>
        )}
      </div>

      {erreur && <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-800">{erreur}</p>}
      {!data && !erreur && <p className="text-gray-600">Chargement…</p>}

      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-gray-200 bg-white p-5">
              <div className="flex items-center gap-3">
                <MessageSquareHeart className="h-7 w-7 text-emerald-600" aria-hidden="true" />
                <span className="text-3xl font-bold text-gray-900">{data.total}</span>
              </div>
              <p className="mt-1 text-gray-600">retours reçus</p>
            </div>
            <div className="rounded-2xl border border-gray-200 bg-white p-5">
              <div className="flex items-center gap-3">
                <Star className="h-7 w-7 fill-amber-400 text-amber-500" aria-hidden="true" />
                <span className="text-3xl font-bold text-gray-900">{data.moyenne ?? "—"}<span className="text-lg text-gray-500"> / 5</span></span>
              </div>
              <p className="mt-1 text-gray-600">note moyenne</p>
            </div>
          </div>

          {data.total === 0 && <p className="text-gray-600">Aucun retour pour le moment. Ils arriveront via la page /retour.</p>}

          <ul className="space-y-4">
            {data.retours.map((r) => (
              <li key={r.id} className="rounded-2xl border border-gray-200 bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-gray-900">
                    {r.nom || "Anonyme"} <span className="font-normal text-gray-600">· {r.profil_label}</span>
                  </p>
                  <p className="flex items-center gap-1 font-semibold text-amber-700">
                    <Star className="h-4 w-4 fill-amber-400 text-amber-500" aria-hidden="true" /> {r.note}/5
                  </p>
                </div>
                {r.contact && <p className="text-sm text-gray-600">Contact : {r.contact}</p>}
                {r.cree_le && <p className="text-sm text-gray-500">{new Date(r.cree_le).toLocaleString("fr-FR")}</p>}
                <dl className="mt-3 space-y-2 text-gray-800">
                  {r.points_positifs && <div><dt className="font-semibold text-emerald-800">Ce qui a plu</dt><dd className="whitespace-pre-line">{r.points_positifs}</dd></div>}
                  {r.difficultes && <div><dt className="font-semibold text-red-800">Ce qui bloque</dt><dd className="whitespace-pre-line">{r.difficultes}</dd></div>}
                  {r.suggestions && <div><dt className="font-semibold text-blue-800">Suggestions</dt><dd className="whitespace-pre-line">{r.suggestions}</dd></div>}
                </dl>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

export default function RetoursPage() {
  return (
    <AuthGuard allowedRoles={["admin"]}>
      <RetoursContent />
    </AuthGuard>
  );
}
