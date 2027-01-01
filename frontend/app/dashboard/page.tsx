"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getDashboard, type DashboardData } from "@/services/dashboard";
import { getMyPosts } from "@/services/forums";
import type { Post } from "@/services/forums";
import { AlertCircle, CheckCircle, ChevronRight, Clock, FileText, MessageSquare } from "lucide-react";

export default function UserDashboard() {
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);

  useEffect(() => {
    getDashboard().then(setDashboard).catch(console.error);
    getMyPosts().then(setPosts).catch(console.error);
  }, []);

  const pending = posts.filter((p) => p.statut === "en_attente");
  return (
    <div>
      <h1 className="text-2xl font-black text-gray-900 mb-2">Mon espace</h1>
      <p className="text-gray-500 mb-8">Suivez la validation de vos publications.</p>

      <div className="grid sm:grid-cols-2 gap-4 mb-8">
        {[
          { label: "En attente", value: dashboard?.stats.posts_pending ?? 0, icon: Clock, bg: "bg-amber-50", text: "text-amber-600" },
          { label: "Approuvées", value: dashboard?.stats.posts_approved ?? 0, icon: CheckCircle, bg: "bg-green-50", text: "text-green-600" },
        ].map((s) => {
          const Icon = s.icon;
          return (
            <div key={s.label} className="bg-white rounded-2xl border border-gray-200 p-5">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl ${s.bg} flex items-center justify-center`}>
                  <Icon className={s.text} size={20} />
                </div>
                <p className="text-2xl font-black text-gray-900">{s.value}</p>
              </div>
              <p className="text-sm text-gray-500 font-semibold mt-2">{s.label}</p>
            </div>
          );
        })}
      </div>

      {pending.length > 0 && (
        <section className="mb-8">
          <h2 className="text-lg font-black text-gray-900 mb-4 flex items-center gap-2">
            <AlertCircle className="text-amber-500" size={20} />
            En attente d&apos;approbation
          </h2>
          <div className="space-y-3">
            {pending.map((p) => (
              <div key={p.id} className="bg-amber-50 border border-amber-200 rounded-xl p-4">
                <p className="font-bold text-gray-900">{p.titre}</p>
                <p className="text-sm text-gray-500">Forum : {p.forum_titre}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="grid sm:grid-cols-2 gap-4">
        {[
          { href: "/profil", label: "Mes publications", desc: "Toutes vos publications sont dans votre profil.", icon: FileText },
          { href: "/forum", label: "Forum", desc: "Posez une question ou répondez à un membre.", icon: MessageSquare },
        ].map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className="flex items-center gap-4 bg-white border border-gray-200 rounded-2xl p-5 hover:border-emerald-300 transition-colors"
          >
            <l.icon className="text-emerald-700 flex-shrink-0" size={22} aria-hidden="true" />
            <span className="flex-1">
              <span className="block font-bold text-gray-900">{l.label}</span>
              <span className="block text-sm text-gray-500">{l.desc}</span>
            </span>
            <ChevronRight className="text-gray-400 flex-shrink-0" size={18} aria-hidden="true" />
          </Link>
        ))}
      </div>
    </div>
  );
}
