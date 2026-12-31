import api from "@/lib/api";
import type { Statut } from "@/lib/editorial";
import type { AuteurPublic, Page } from "@/services/evenements";

export type ArticlePayload = {
  titre: string;
  resume: string;
  contenu: string;
  categorie: string;
  image_url: string | null;
  image_alt: string | null;
};

export type ArticleApercu = Omit<ArticlePayload, "contenu"> & {
  id: number;
  statut: Statut;
  publie_le: string | null;
  auteur: AuteurPublic;
  cree_le: string;
};

export type Article = ArticleApercu & { contenu: string };

export async function getArticles(
  params: { categorie?: string; exclure?: number; skip?: number; limit?: number } = {},
): Promise<Page<ArticleApercu>> {
  const { data } = await api.get<Page<ArticleApercu>>("/api/articles/", { params });
  return data;
}

export async function getArticle(id: number): Promise<Article> {
  const { data } = await api.get<Article>(`/api/articles/${id}`);
  return data;
}

export async function getMesArticles(): Promise<Article[]> {
  const { data } = await api.get<Article[]>("/api/articles/me");
  return data;
}

export async function saveArticle(payload: ArticlePayload, id?: number): Promise<Article> {
  const { data } = id
    ? await api.put<Article>(`/api/articles/${id}`, payload)
    : await api.post<Article>("/api/articles/", payload);
  return data;
}

export async function setStatutArticle(id: number, statut: "publie" | "refuse") {
  await api.put(`/api/articles/${id}/statut`, { statut });
}

export async function deleteArticle(id: number) {
  await api.delete(`/api/articles/${id}`);
}

export async function uploadImageArticle(fichier: File): Promise<string> {
  const form = new FormData();
  form.append("file", fichier);
  const { data } = await api.post<{ image_url: string }>("/api/uploads/article", form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data.image_url;
}
