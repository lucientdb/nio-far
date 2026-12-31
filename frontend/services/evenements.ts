import api from "@/lib/api";
import type { Statut } from "@/lib/editorial";

export type AuteurPublic = { id: number; nom: string; role: string };

export type EvenementPayload = {
  titre: string;
  description: string;
  categorie: string;
  debut: string;
  fin: string;
  lieu: string | null;
  ville: string | null;
  en_ligne: boolean;
  gratuit: boolean;
  organisateur: string;
  lien: string | null;
  accessibilite: string[];
};

export type Evenement = EvenementPayload & {
  id: number;
  statut: Statut;
  auteur: AuteurPublic;
  cree_le: string;
};

export type Page<T> = { total: number; items: T[] };

export type FiltresAgenda = {
  periode?: "a_venir" | "passes" | "tous";
  du?: string;
  au?: string;
  categorie?: string;
  ville?: string;
  en_ligne?: boolean;
  gratuit?: boolean;
  accessibilite?: string;
  skip?: number;
  limit?: number;
};

export async function getEvenements(params: FiltresAgenda = {}): Promise<Page<Evenement>> {
  const { data } = await api.get<Page<Evenement>>("/api/evenements/", { params });
  return data;
}

export async function getVillesAgenda(): Promise<string[]> {
  const { data } = await api.get<string[]>("/api/evenements/villes");
  return data;
}

export async function getEvenement(id: number): Promise<Evenement> {
  const { data } = await api.get<Evenement>(`/api/evenements/${id}`);
  return data;
}

export async function getMesEvenements(): Promise<Evenement[]> {
  const { data } = await api.get<Evenement[]>("/api/evenements/me");
  return data;
}

export async function saveEvenement(payload: EvenementPayload, id?: number): Promise<Evenement> {
  const { data } = id
    ? await api.put<Evenement>(`/api/evenements/${id}`, payload)
    : await api.post<Evenement>("/api/evenements/", payload);
  return data;
}

export async function setStatutEvenement(id: number, statut: "publie" | "refuse") {
  await api.put(`/api/evenements/${id}/statut`, { statut });
}

export async function deleteEvenement(id: number) {
  await api.delete(`/api/evenements/${id}`);
}
