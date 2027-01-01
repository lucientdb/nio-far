import api from "@/lib/api";

export type CompteAVerifier = {
  id: number;
  nom: string;
  prenom: string;
  email: string;
  role: "expert" | "entreprise" | "ong";
  specialite?: string | null;
  entreprise_nom?: string | null;
  cree_le: string;
};

type Compte = CompteAVerifier & { est_actif: boolean; est_verifie: boolean };

export async function getComptesAVerifier(): Promise<CompteAVerifier[]> {
  const { data } = await api.get<CompteAVerifier[]>("/api/admin/users/pending");
  return data;
}

export async function getRecruteursVerifies(): Promise<CompteAVerifier[]> {
  const listes = await Promise.all(
    ["entreprise", "ong"].map((role) => api.get<Compte[]>("/api/admin/users", { params: { role } })),
  );
  return listes.flatMap(({ data }) => data).filter((c) => c.est_verifie);
}

export async function verifierCompte(id: number) {
  await api.put(`/api/admin/users/${id}/verify`);
}

export async function retirerVerification(id: number) {
  await api.put(`/api/admin/users/${id}/unverify`);
}
