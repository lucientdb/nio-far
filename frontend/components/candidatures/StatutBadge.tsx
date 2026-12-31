import type { StatutCandidature } from "@/services/candidatures";

const STATUTS: Record<StatutCandidature, { label: string; style: string }> = {
  envoyee: { label: "Envoyée", style: "bg-gray-100 text-gray-800" },
  vue: { label: "Vue par le recruteur", style: "bg-amber-100 text-amber-800" },
  retenue: { label: "Retenue", style: "bg-emerald-100 text-emerald-800" },
  refusee: { label: "Non retenue", style: "bg-red-50 text-red-800" },
};

export default function StatutBadge({ statut }: { statut: StatutCandidature }) {
  const { label, style } = STATUTS[statut];
  return <span className={`text-xs font-bold px-2.5 py-1 rounded-full whitespace-nowrap ${style}`}>{label}</span>;
}
