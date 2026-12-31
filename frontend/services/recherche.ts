import api from "@/lib/api";

export type TypeContenu =
  | "article" | "evenement" | "emploi" | "guide" | "service"
  | "expert" | "podcast" | "discussion" | "temoignage";

export type Resultat = {
  type: TypeContenu;
  id: number;
  titre: string;
  sous_titre: string | null;
  extrait: string;
  ville: string | null;
  date: string | null;
};

export type ReponseRecherche = {
  total: number;
  par_type: Partial<Record<TypeContenu, number>>;
  items: Resultat[];
};

export type CriteresRecherche = {
  q: string;
  types: TypeContenu[];
  ville: string;
  periode: string;
  tri: string;
  skip?: number;
  limit?: number;
};

export async function rechercher(c: CriteresRecherche, signal?: AbortSignal): Promise<ReponseRecherche> {
  const params = new URLSearchParams();
  if (c.q) params.set("q", c.q);
  c.types.forEach((t) => params.append("type", t));
  if (c.ville) params.set("ville", c.ville);
  if (c.periode) params.set("periode", c.periode);
  if (c.tri) params.set("tri", c.tri);
  if (c.skip) params.set("skip", String(c.skip));
  if (c.limit) params.set("limit", String(c.limit));
  const { data } = await api.get<ReponseRecherche>("/api/recherche/", { params, signal });
  return data;
}

/** Page où lire le résultat. */
export function lienResultat(r: Resultat): string {
  const q = encodeURIComponent(r.titre);
  switch (r.type) {
    case "article": return `/articles/${r.id}`;
    case "evenement": return `/agenda/${r.id}`;
    case "discussion": return `/forum/post/${r.id}`;
    case "emploi": return `/emploi?offre=${r.id}`;
    case "guide": return `/education?q=${q}`;
    case "expert": return `/education?onglet=experts&q=${q}`;
    case "service": return `/services?q=${q}`;
    case "podcast": return `/medias?q=${q}`;
    case "temoignage": return `/temoignages?q=${q}`;
  }
}
