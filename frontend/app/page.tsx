"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  CalendarDays,
  Clock,
  Heart,
  MessageCircle,
  Mic,
  Newspaper,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import ALaUne from "@/components/editorial/ALaUne";
import { getPublicStats, type PublicStats } from "@/services/stats";
import { getJobs, type Job } from "@/services/jobs";
import { getPodcasts, type Podcast } from "@/services/podcasts";
import { isAuthenticated } from "@/lib/auth";
import { getTemoignages, serviceLabel, type Temoignage } from "@/services/temoignages";
import { phraseLieu } from "@/lib/voix/phrases";

const rubriquesBase: Array<{
  href: string;
  icon: LucideIcon;
  label: string;
  desc: string;
  color: string;
  countKey?: keyof PublicStats;
  countSuffix?: string;
}> = [
  { href: "/forum", icon: MessageCircle, label: "Forum & communauté", desc: "Échanges, questions, soutien entre membres.", countKey: "posts_count", countSuffix: "discussions", color: "emerald" },
  { href: "/medias", icon: Mic, label: "Médias & podcasts", desc: "Épisodes audio et vidéo, galerie photo.", countKey: "podcasts_count", countSuffix: "épisodes", color: "purple" },
  { href: "/emploi", icon: Briefcase, label: "Emploi & opportunités", desc: "Offres adaptées, stages, bénévolat.", countKey: "jobs_count", countSuffix: "offres", color: "amber" },
  { href: "/temoignages", icon: Heart, label: "Témoignages", desc: "Parcours réels et histoires inspirantes.", countKey: "temoignages_count", countSuffix: "histoires", color: "rose" },
  { href: "/education", icon: BookOpen, label: "Éducation & experts", desc: "Guides pratiques et experts à contacter.", countKey: "experts_count", countSuffix: "experts", color: "blue" },
  { href: "/agenda", icon: CalendarDays, label: "Agenda", desc: "Formations, ateliers et rencontres accessibles.", countKey: "evenements_count", countSuffix: "à venir", color: "emerald" },
  { href: "/articles", icon: Newspaper, label: "Articles", desc: "Actualités, droits et conseils pratiques.", countKey: "articles_count", countSuffix: "articles", color: "blue" },
  { href: "/profil", icon: Users, label: "Mon profil", desc: "Vos publications et vos informations personnelles.", color: "emerald" },
  { href: "/services", icon: ShieldCheck, label: "Services & droits", desc: "Aides de l'État, centres spécialisés, associations et ONG.", color: "green" },
];

const colorMap: Record<string, { bg: string; text: string; border: string; pill: string }> = {
  emerald: { bg: "bg-emerald-50", text: "text-emerald-700", border: "hover:border-emerald-300", pill: "bg-emerald-100 text-emerald-700" },
  purple: { bg: "bg-purple-50", text: "text-purple-700", border: "hover:border-purple-300", pill: "bg-emerald-100 text-purple-700" },
  amber: { bg: "bg-amber-50", text: "text-amber-700", border: "hover:border-amber-300", pill: "bg-amber-100 text-amber-700" },
  rose: { bg: "bg-rose-50", text: "text-rose-700", border: "hover:border-rose-300", pill: "bg-rose-100 text-rose-700" },
  blue: { bg: "bg-emerald-50", text: "text-emerald-700", border: "hover:border-emerald-300", pill: "bg-emerald-100 text-emerald-700" },
  green: { bg: "bg-green-50", text: "text-green-700", border: "hover:border-green-300", pill: "bg-green-100 text-green-700" },
};

const AVATAR_BGS = [
  "bg-emerald-100 text-emerald-800",
  "bg-emerald-100 text-emerald-800",
  "bg-emerald-100 text-emerald-800",
  "bg-amber-100 text-amber-800",
  "bg-rose-100 text-rose-800",
];

const EMPTY_STATS: PublicStats = {
  users_count: 0,
  posts_count: 0,
  jobs_count: 0,
  temoignages_count: 0,
  experts_count: 0,
  podcasts_count: 0,
  forums_count: 0,
  ressources_count: 0,
  services_count: 0,
  photos_count: 0,
  evenements_count: 0,
  articles_count: 0,
};

function formatNum(n: number) {
  return n.toLocaleString("fr-FR");
}

/** Le compteur d'une rubrique, ou null s'il n'y a rien à compter (on n'affiche pas « 0 offre »). */
function rubriqueCount(stats: PublicStats, r: (typeof rubriquesBase)[number]): string | null {
  // ?? 0 : une copie hors ligne plus ancienne peut ne pas avoir les compteurs récents
  const n = (r.countKey && stats[r.countKey]) ?? 0;
  if (!n) return null;
  const suffix = n === 1 ? r.countSuffix?.replace(/s$/, "") : r.countSuffix;
  return `${formatNum(n)} ${suffix ?? ""}`.trim();
}

function jobSigle(entreprise: string) {
  return entreprise.slice(0, 3).toUpperCase();
}

function isToday(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

function isNewJob(iso: string) {
  return Date.now() - new Date(iso).getTime() < 7 * 24 * 60 * 60 * 1000;
}

function temoignageInitiales(t: Temoignage) {
  return `${t.auteur.prenom?.[0] ?? ""}${t.auteur.nom?.[0] ?? ""}`.toUpperCase();
}

function RubriqueCountSkeleton() {
  return <span className="inline-block h-7 w-28 bg-gray-200 rounded-lg animate-pulse" />;
}

function JobRowSkeleton() {
  return (
    <div className="flex items-center gap-4 px-5 py-4 border-b border-gray-100 last:border-b-0 animate-pulse">
      <div className="w-10 h-10 rounded-xl bg-gray-200 flex-shrink-0" />
      <div className="flex-1 space-y-2">
        <div className="h-4 w-2/3 bg-gray-200 rounded" />
        <div className="h-3 w-1/2 bg-gray-200 rounded" />
        <div className="flex gap-1.5">
          <div className="h-5 w-16 bg-gray-200 rounded-full" />
          <div className="h-5 w-20 bg-gray-200 rounded-full" />
        </div>
      </div>
    </div>
  );
}

function TemoignageSkeleton() {
  return (
    <div className="animate-pulse space-y-4">
      <div className="h-4 w-full bg-gray-200 rounded" />
      <div className="h-4 w-5/6 bg-gray-200 rounded" />
      <div className="h-4 w-2/3 bg-gray-200 rounded" />
      <div className="flex items-center gap-2 pt-4 border-t border-gray-100">
        <div className="w-9 h-9 rounded-full bg-gray-200" />
        <div className="space-y-1">
          <div className="h-3 w-24 bg-gray-200 rounded" />
          <div className="h-3 w-32 bg-gray-200 rounded" />
        </div>
      </div>
    </div>
  );
}

export default function HomePage() {
  const [stats, setStats] = useState<PublicStats>(EMPTY_STATS);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [jobsTodayCount, setJobsTodayCount] = useState(0);
  const [temoignages, setTemoignages] = useState<Temoignage[]>([]);
  const [loadingStats, setLoadingStats] = useState(true);
  const [loadingJobs, setLoadingJobs] = useState(true);
  const [loadingTemoignages, setLoadingTemoignages] = useState(true);
  const [podcast, setPodcast] = useState<Podcast | null>(null);
  const [loadingPodcast, setLoadingPodcast] = useState(true);
  const [temoignageIdx, setTemoignageIdx] = useState(0);
  // null = not yet known (SSR), true/false set after mount to avoid hydration mismatch
  const [isAuth, setIsAuth] = useState<boolean | null>(null);

  useEffect(() => {
    setIsAuth(isAuthenticated());
    getPublicStats()
      .then(setStats)
      .catch(() => setStats(EMPTY_STATS))
      .finally(() => setLoadingStats(false));
  }, []);

  useEffect(() => {
    getJobs()
      .then((all) => {
        setJobsTodayCount(all.filter((j) => isToday(j.cree_le)).length);
        setJobs(all.slice(0, 3));
      })
      .catch(() => {
        setJobs([]);
        setJobsTodayCount(0);
      })
      .finally(() => setLoadingJobs(false));
  }, []);

  useEffect(() => {
    getPodcasts()
      .then((all) => setPodcast(all[0] ?? null))
      .catch(() => setPodcast(null))
      .finally(() => setLoadingPodcast(false));
  }, []);

  useEffect(() => {
    getTemoignages()
      .then((all) => setTemoignages(all.slice(0, 3)))
      .catch(() => setTemoignages([]))
      .finally(() => setLoadingTemoignages(false));
  }, []);

  const t = temoignages[temoignageIdx];

  return (
    <div className="min-h-screen bg-white">

      {/* ===== HERO ===== */}
      <section className="relative overflow-hidden border-b border-gray-100">
        <div className="absolute inset-0 bg-gradient-to-br from-emerald-50 via-white to-blue-50 pointer-events-none" />
        <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-100 rounded-full opacity-20 -translate-y-1/2 translate-x-1/3 pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-64 h-64 bg-emerald-100 rounded-full opacity-20 translate-y-1/2 -translate-x-1/3 pointer-events-none" />

        <div className="relative max-w-6xl mx-auto px-6 py-16 grid md:grid-cols-2 gap-10 items-center">
          <div>
            <h1 className="text-5xl md:text-6xl font-black text-gray-900 leading-tight mb-4">
              Ensemble,{" "}
              <span className="text-emerald-700 relative">
                bâtissons
                <span className="absolute -bottom-1 left-0 w-full h-1 bg-emerald-700 rounded-full" />
              </span>{" "}
              une société inclusive
            </h1>
            <p className="text-lg md:text-xl text-gray-800 leading-relaxed mb-8 max-w-xl font-semibold">
              Ressources, communauté, emploi et droits pour les personnes en situation de handicap au Sénégal. Gratuit, accessible, pensé pour vous.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <Link
                href="/inscription"
                className="inline-flex items-center gap-2 bg-emerald-700 text-white text-lg font-black px-7 py-4 rounded-2xl hover:bg-emerald-800 transition-all hover:shadow-xl hover:-translate-y-1 border-2 border-emerald-900"
              >
                <Users className="h-6 w-6" /> Rejoindre la communauté
              </Link>
            </div>
          </div>

          <div className="hidden md:flex items-center justify-center" aria-hidden="true">
            <div className="relative">
              <div className="w-64 h-64 rounded-full bg-emerald-700 flex items-center justify-center shadow-xl border-4 border-emerald-900">
                <Users className="h-32 w-32 text-white" />
              </div>
              <div className="absolute -top-4 -right-4 bg-white border-2 border-emerald-700 rounded-2xl px-4 py-3 shadow-lg text-base flex items-center gap-3 font-bold text-gray-900">
                <Briefcase className="h-5 w-5 text-emerald-700" />
                <span>Emploi</span>
              </div>
              <div className="absolute -bottom-4 -left-6 bg-white border-2 border-emerald-700 rounded-2xl px-4 py-3 shadow-lg text-base flex items-center gap-3 font-bold text-gray-900">
                <MessageCircle className="h-5 w-5 text-emerald-700" />
                <span>Forum</span>
              </div>
              <div className="absolute top-1/2 -right-10 bg-emerald-700 text-white rounded-2xl px-4 py-3 shadow-lg text-base flex items-center gap-3 font-bold border-2 border-emerald-900">
                <BookOpen className="h-5 w-5" />
                <span>Experts</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===== RUBRIQUES ===== */}
      <section className="max-w-6xl mx-auto px-6 py-14">
        <div className="flex items-end justify-between mb-8">
          <div>
            <p className="text-sm font-black text-emerald-800 uppercase tracking-widest mb-2">La plateforme</p>
            <h2 className="text-4xl font-black text-gray-900">Tout ce dont vous avez besoin</h2>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {rubriquesBase.map((r) => {
            const c = colorMap[r.color];
            const count = rubriqueCount(stats, r);
            return (
              <Link
                key={r.href}
                href={r.href}
                data-voix={`Rubrique ${r.label}. ${r.desc}${!loadingStats && r.countKey && count ? ` Elle contient ${count.replace(/^(\S+) à venir$/, (_, n) => `${n} événement${n === "1" ? "" : "s"} à venir`)}.` : ""}`}
                className={`group border-2 border-gray-400 ${c.border} rounded-2xl p-6 transition-all duration-200 hover:shadow-lg hover:-translate-y-1 flex flex-col items-stretch gap-4 bg-white hover:border-emerald-700`}
              >
                <div className={`w-14 h-14 ${c.bg} rounded-xl flex items-center justify-center`}>
                  <r.icon className="h-8 w-8 text-current font-bold" />
                </div>
                <div>
                  <h3 className={`text-lg font-black text-gray-900 mb-2 group-hover:${c.text} transition-colors`}>
                    {r.label}
                  </h3>
                  <p className="text-base text-gray-800 leading-relaxed font-semibold">{r.desc}</p>
                </div>
                <div className="mt-auto flex items-center justify-between">
                  {loadingStats && r.countKey ? (
                    <RubriqueCountSkeleton />
                  ) : count && (
                    <span className={`text-sm font-black px-3 py-1.5 rounded-lg border border-current ${c.pill}`}>{count}</span>
                  )}
                  <span className={`ml-auto text-base ${c.text} font-black`}>Voir →</span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <ALaUne />

      {/* ===== PODCAST + TÉMOIGNAGE ===== */}
      <section className="bg-gray-50 border-y border-gray-100 py-14">
        <div className="max-w-6xl mx-auto px-6 grid md:grid-cols-2 gap-8">

          <div>
            <p className="text-sm font-semibold text-purple-600 uppercase tracking-widest mb-1">Médias</p>
            <h2 className="text-2xl md:text-3xl font-semibold text-gray-900 mb-5">Dernier épisode</h2>
            <div className="bg-white border border-gray-100 rounded-2xl p-5 hover:shadow-md transition-shadow">
              {loadingPodcast ? (
                <div className="animate-pulse space-y-4">
                  <div className="flex items-start gap-4">
                    <div className="w-14 h-14 rounded-xl bg-gray-200 flex-shrink-0" />
                    <div className="flex-1 space-y-2">
                      <div className="h-4 w-20 bg-gray-200 rounded-full" />
                      <div className="h-4 w-full bg-gray-200 rounded" />
                      <div className="h-3 w-32 bg-gray-200 rounded" />
                    </div>
                  </div>
                  <div className="h-10 bg-gray-100 rounded-full" />
                </div>
              ) : !podcast ? (
                <p className="text-sm text-gray-400 text-center py-6">Aucun épisode disponible pour le moment.</p>
              ) : (
                <div className="flex items-start gap-4">
                  <div className="w-14 h-14 rounded-xl bg-emerald-100 flex items-center justify-center flex-shrink-0">
                    <Mic className="h-8 w-8 text-purple-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <span data-voix={podcast.format === "video" ? "Épisode en vidéo." : "Épisode audio."} className="inline-block text-xs font-medium bg-purple-50 text-purple-700 px-2.5 py-0.5 rounded-full mb-2">
                      {podcast.format === "video" ? "Vidéo" : "Audio"}
                    </span>
                    <h3 className="text-base font-semibold text-gray-900 leading-snug mb-1">{podcast.titre}</h3>
                    {podcast.description && (
                      <p className="text-sm text-gray-600 line-clamp-2">{podcast.description}</p>
                    )}
                    <p data-voix={`Publié le ${new Date(podcast.cree_le).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}.`} className="text-sm text-gray-500 flex items-center gap-1.5 mt-1">
                      <Clock className="h-4 w-4" aria-hidden="true" />
                      {new Date(podcast.cree_le).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}
                    </p>
                  </div>
                </div>
              )}
              <Link href="/medias" className="mt-4 flex items-center justify-center gap-1 text-xs text-gray-400 hover:text-emerald-600 transition-colors border-t border-gray-100 pt-3">
                Voir tous les épisodes →
              </Link>
            </div>
          </div>

          <div>
            <p className="text-sm font-semibold text-rose-600 uppercase tracking-widest mb-1">Communauté</p>
            <h2 className="text-2xl md:text-3xl font-semibold text-gray-900 mb-5">Ils témoignent</h2>
            <div className="bg-white border border-gray-100 rounded-2xl p-5 hover:shadow-md transition-shadow">
              {loadingTemoignages ? (
                <TemoignageSkeleton />
              ) : temoignages.length === 0 ? (
                <p className="text-sm text-gray-400 text-center py-8">Aucun témoignage publié pour le moment.</p>
              ) : (
                <>
                  <p className="text-4xl text-emerald-200 font-serif leading-none mb-3">&ldquo;</p>
                  <p className="text-base text-gray-600 leading-relaxed italic font-serif mb-5 min-h-[88px]">
                    {t.contenu}
                  </p>
                  <div className="flex items-center justify-between border-t border-gray-100 pt-4">
                    <div data-voix={`Témoignage de ${t.auteur.prenom} ${t.auteur.nom?.[0] ?? ""}, à propos de : ${serviceLabel(t.service) || t.titre}.`} className="flex items-center gap-2">
                      <div className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-medium flex-shrink-0 ${AVATAR_BGS[temoignageIdx % AVATAR_BGS.length]}`}>
                        {temoignageInitiales(t)}
                      </div>
                      <div>
                        <div className="text-xs font-medium text-gray-900">
                          {t.auteur.prenom} {t.auteur.nom?.[0]}.
                        </div>
                        <div className="text-xs text-gray-400">
                          {serviceLabel(t.service) || t.titre}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {temoignages.map((_, i) => (
                        <button
                          key={i}
                          onClick={() => setTemoignageIdx(i)}
                          aria-label={`Témoignage ${i + 1}`}
                          aria-current={i === temoignageIdx}
                        >
                          <span className={`h-2 rounded-full transition-all ${i === temoignageIdx ? "bg-emerald-600 w-4" : "bg-gray-300 w-2"}`} />
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ===== OFFRES D'EMPLOI ===== */}
      <section className="max-w-6xl mx-auto px-6 py-14">
        <div className="flex items-end justify-between mb-6">
          <div>
            <p className="text-xs font-medium text-amber-600 uppercase tracking-widest mb-1">Emploi</p>
            <h2 className="text-3xl font-semibold text-gray-900">Offres récentes</h2>
          </div>
          <Link href="/emploi" className="text-sm text-emerald-600 hover:underline">Voir toutes les offres →</Link>
        </div>
        <div className="border border-gray-100 rounded-2xl overflow-hidden shadow-sm">
          {jobsTodayCount > 0 && (
            <p className="px-5 py-3 border-b border-gray-100 bg-gray-50 text-xs text-gray-500">
              {`${formatNum(jobsTodayCount)} nouvelle${jobsTodayCount > 1 ? "s" : ""} offre${jobsTodayCount > 1 ? "s" : ""} aujourd'hui`}
            </p>
          )}
          {loadingJobs ? (
            <>
              <JobRowSkeleton />
              <JobRowSkeleton />
              <JobRowSkeleton />
            </>
          ) : jobs.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-10">Aucune offre d&apos;emploi disponible pour le moment.</p>
          ) : (
            jobs.map((o, i) => {
              const bg = AVATAR_BGS[i % AVATAR_BGS.length];
              const tags = [o.type_contrat].filter(Boolean) as string[];
              const nouveau = isNewJob(o.cree_le);
              return (
                <Link
                  key={o.id}
                  href="/emploi"
                  data-voix={[
                    `${nouveau ? "Nouvelle offre" : "Offre"} d'emploi : ${o.titre}, chez ${o.entreprise}.`,
                    o.lieu && phraseLieu({ nom: "Le poste" }, o.lieu),
                    o.type_contrat && `Type de contrat : ${o.type_contrat}.`,
                  ].filter(Boolean).join(" ")}
                  className="flex items-center gap-4 px-5 py-4 border-b border-gray-100 last:border-b-0 hover:bg-gray-50 transition-colors group"
                >
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-xs font-medium flex-shrink-0 ${bg}`}>
                    {jobSigle(o.entreprise)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-gray-900 group-hover:text-emerald-700 transition-colors truncate">
                      {o.titre}
                    </div>
                    <div className="text-xs text-gray-400 mb-1.5">
                      {o.entreprise}{o.lieu ? ` · ${o.lieu}` : ""}
                    </div>
                    {tags.length > 0 && (
                      <div className="flex gap-1.5 flex-wrap">
                        {tags.map((tag) => (
                          <span key={tag} className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full">
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {nouveau && (
                      <span className="text-xs bg-emerald-50 text-emerald-700 font-medium px-2.5 py-1 rounded-full">
                        Nouveau
                      </span>
                    )}
                    <span className="text-gray-300 group-hover:text-emerald-500 transition-colors text-lg">→</span>
                  </div>
                </Link>
              );
            })
          )}
        </div>
      </section>

      {/* ===== CTA FINAL - Uniquement pour les non-authentifiés ===== */}
      {isAuth === false && (
        <section className="max-w-6xl mx-auto px-6 pb-16">
          <div className="relative overflow-hidden bg-emerald-600 rounded-3xl px-8 py-12 text-center">
            <div className="absolute inset-0 bg-gradient-to-br from-emerald-500 to-emerald-700 pointer-events-none" />
            <div className="absolute top-0 right-0 w-64 h-64 bg-white opacity-5 rounded-full -translate-y-1/2 translate-x-1/3 pointer-events-none" />
            <div className="relative">
              <p className="text-emerald-100 text-sm mb-3">
                {loadingStats ? (
                  <span className="inline-block h-4 w-40 bg-emerald-500/50 rounded animate-pulse mx-auto" />
                ) : (
                  `Rejoignez ${formatNum(stats.users_count)} membre${stats.users_count > 1 ? "s" : ""}`
                )}
              </p>
              <h2 className="text-3xl font-medium text-white mb-4">
                Prêt à rejoindre la communauté ?
              </h2>
              <p className="text-emerald-100 text-sm mb-8 max-w-md mx-auto">
                Inscription gratuite, accès immédiat à toutes les ressources, forum, offres d&apos;emploi et experts.
              </p>
              <div className="flex items-center justify-center gap-3 flex-wrap">
                <Link
                  href="/inscription"
                  className="inline-flex items-center gap-2 bg-white text-emerald-700 font-semibold text-base px-6 py-3 rounded-xl hover:bg-emerald-50 transition-all hover:shadow-md"
                >
                  <Sparkles className="h-4 w-4" /> Créer mon compte gratuitement
                </Link>
                <Link
                  href="/forum"
                  className="inline-flex items-center gap-2 border border-emerald-400 text-white text-base px-6 py-3 rounded-xl hover:bg-emerald-500 transition-all"
                >
                  Explorer le forum <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </section>
      )}

    </div>
  );
}
