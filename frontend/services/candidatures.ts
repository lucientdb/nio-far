import api from "@/lib/api";

export type StatutCandidature = "envoyee" | "vue" | "retenue" | "refusee";

export type Candidature = {
  id: number;
  offre: { id: number; titre: string; entreprise: string };
  message: string | null;
  statut: StatutCandidature;
  cv_type: "pdf" | "docx";
  cv_disponible: boolean;
  cv_expire_le: string;
  cv_consulte_le: string | null;
  cree_le: string;
};

export type CandidatureRecue = Candidature & {
  candidat: { id: number; nom: string; prenom: string; avatar_url?: string | null; role: string };
};

export const CV_MAX_MO = 3;

export async function postuler(jobId: number, message: string, cv: File, consentement: boolean) {
  const formData = new FormData();
  formData.append("job_id", String(jobId));
  formData.append("message", message);
  formData.append("consentement", String(consentement));
  formData.append("cv", cv);
  const { data } = await api.post<Candidature>("/api/candidatures/", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}

export async function getMesCandidatures(): Promise<Candidature[]> {
  const { data } = await api.get<Candidature[]>("/api/candidatures/me");
  return data;
}

export async function getCandidaturesRecues(skip = 0, limit = 50): Promise<CandidatureRecue[]> {
  const { data } = await api.get<CandidatureRecue[]>("/api/candidatures/recues", { params: { skip, limit } });
  return data;
}

export async function changerStatut(id: number, statut: "retenue" | "refusee") {
  const { data } = await api.put<CandidatureRecue>(`/api/candidatures/${id}/statut`, { statut });
  return data;
}

export async function retirerCandidature(id: number) {
  await api.delete(`/api/candidatures/${id}`);
}

/** Télécharge le CV (l'accès exige le jeton : un simple lien ne suffit pas). */
export async function telechargerCv(id: number): Promise<void> {
  const { data, headers } = await api.get<Blob>(`/api/candidatures/${id}/cv`, { responseType: "blob" });
  const nom = /filename="([^"]+)"/.exec(String(headers["content-disposition"] ?? ""))?.[1] ?? "CV";
  const url = URL.createObjectURL(data);
  const lien = document.createElement("a");
  lien.href = url;
  lien.download = nom;
  document.body.appendChild(lien);
  lien.click();
  lien.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Message d'erreur affichable, y compris quand la réponse attendue était un fichier. */
export async function messageErreur(err: unknown, defaut: string): Promise<string> {
  const data = (err as { response?: { data?: unknown } })?.response?.data;
  try {
    const corps = data instanceof Blob ? JSON.parse(await data.text()) : data;
    const detail = (corps as { detail?: unknown } | undefined)?.detail;
    if (typeof detail === "string") return detail;
  } catch { /* réponse illisible : message par défaut */ }
  return defaut;
}
