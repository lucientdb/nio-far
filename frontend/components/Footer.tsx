import Link from "next/link";
import { Heart, Phone } from "lucide-react";
import ContactForm from "@/components/ContactForm";

export default function Footer() {
  return (
    <footer className="bg-white text-gray-900 mt-20 border-t border-emerald-700">
      <div className="max-w-7xl mx-auto px-6 py-10">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-10 mb-8">
          <div className="flex flex-col h-full">
            <img src="/logo.png" alt="Nio Far" className="h-32 w-auto object-contain mb-4" />
            <p className="text-sm leading-relaxed text-gray-700 max-w-xl">
              Nio Far accompagne les personnes en situation de handicap au Sénégal avec des ressources, des forums, des offres d'emploi et des services engagés.
            </p>
          </div>

          <div>
            <h3 className="text-lg font-bold text-gray-900 mb-5">Pages principales</h3>
            <ul className="space-y-3 text-sm text-gray-600">
              <li><Link href="/forum" className="hover:text-emerald-700 transition-colors">Forum</Link></li>
              <li><Link href="/medias" className="hover:text-emerald-700 transition-colors">Médias</Link></li>
              <li><Link href="/emploi" className="hover:text-emerald-700 transition-colors">Emploi</Link></li>
              <li><Link href="/education" className="hover:text-emerald-700 transition-colors">Éducation</Link></li>
              <li><Link href="/agenda" className="hover:text-emerald-700 transition-colors">Agenda</Link></li>
              <li><Link href="/articles" className="hover:text-emerald-700 transition-colors">Articles</Link></li>
              <li><Link href="/services" className="hover:text-emerald-700 transition-colors">Services</Link></li>
            </ul>
          </div>

          <div id="contact" className="scroll-mt-28">
            <h3 className="text-lg font-bold text-gray-900 mb-5">Contact</h3>
            <p className="text-sm text-gray-600 leading-relaxed mb-5">
              Un besoin ? Une question ? Nous sommes là pour vous aider.
            </p>
            <div className="space-y-5 text-sm text-gray-700">
              <div className="flex items-center gap-3">
                <Phone className="h-5 w-5 text-emerald-700" aria-hidden="true" />
                <a href="tel:+221773456712" className="hover:text-emerald-700 transition-colors">+221 77 345 67 12</a>
              </div>
              <ContactForm />
            </div>
          </div>
        </div>

        <div className="border-t border-emerald-700 pt-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4 text-sm text-gray-600">
          <p>© 2026 Nio Far — Tous droits réservés</p>
          <nav aria-label="Informations légales" className="flex flex-wrap gap-x-5 gap-y-2">
            <Link href="/conditions" className="hover:text-emerald-700 transition-colors">Conditions d&apos;utilisation</Link>
            <Link href="/confidentialite" className="hover:text-emerald-700 transition-colors">Politique de confidentialité</Link>
          </nav>
          <p className="flex items-center gap-2 text-gray-600">
            <Heart className="h-4 w-4 text-emerald-700" /> Construit pour l'inclusion
          </p>
        </div>
      </div>
    </footer>
  );
}