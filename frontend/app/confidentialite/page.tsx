import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";

export const metadata: Metadata = {
  title: "Politique de confidentialité — Nio Far",
  description: "Comment Nio Far collecte, utilise et protège vos données personnelles, conformément à la loi sénégalaise.",
};

export default function ConfidentialitePage() {
  return (
    <LegalPage
      titre="Politique de confidentialité"
      miseAJour="31 décembre 2026"
      intro={
        <p>
          Nio Far est une plateforme d&apos;inclusion pour les personnes en situation de handicap au Sénégal. Nous
          respectons votre vie privée. Cette page explique quelles données nous collectons, pourquoi, combien de temps
          nous les gardons et quels sont vos droits, conformément à la <strong>loi n° 2008-12 du 25 janvier 2008 sur la
          protection des données à caractère personnel</strong>.
        </p>
      }
      sections={[
        {
          titre: "Responsable du traitement",
          contenu: (
            <p>
              Le responsable du traitement est l&apos;équipe Nio Far. Pour toute question sur vos données, contactez-nous
              au <a href="tel:+221773456712" className="text-emerald-700 underline">+221 77 345 67 12</a> ou via le
              formulaire de contact en bas de chaque page.
            </p>
          ),
        },
        {
          titre: "Données collectées",
          contenu: (
            <>
              <p>Nous collectons uniquement les données nécessaires au fonctionnement de la plateforme :</p>
              <ul>
                <li><strong>Compte</strong> : nom, prénom, adresse e-mail, mot de passe (stocké chiffré, jamais lisible), rôle (membre, expert, entreprise, ONG).</li>
                <li><strong>Profil (facultatif)</strong> : photo, biographie, ville, nom d&apos;usage, et pour les organisations leur nom, contact et domaine d&apos;intervention.</li>
                <li><strong>Type de handicap (facultatif)</strong> : c&apos;est une donnée de santé, dite « sensible » par la loi. Vous seul décidez de la renseigner ; elle n&apos;est jamais affichée sur votre profil public.</li>
                <li><strong>Contenus</strong> : publications, commentaires, témoignages, offres d&apos;emploi, messages privés.</li>
                <li><strong>Candidatures</strong> : votre CV et le message qui l&apos;accompagne, seulement si vous postulez à une offre.</li>
                <li><strong>Formulaire de contact</strong> : nom, e-mail et message, utilisés seulement pour vous répondre.</li>
                <li><strong>Données techniques</strong> : jetons de connexion gardés dans votre navigateur pour rester connecté. Nous n&apos;utilisons ni publicité ni traceur publicitaire.</li>
                <li><strong>Consultation hors ligne</strong> : votre navigateur garde une copie des pages et des listes publiques (services, formations, offres d&apos;emploi, agenda et articles, sans le nom de la personne qui publie). Vos messages, votre profil et vos candidatures n&apos;y sont jamais enregistrés.</li>
              </ul>
            </>
          ),
        },
        {
          titre: "Pourquoi nous utilisons vos données",
          contenu: (
            <ul>
              <li>Créer et sécuriser votre compte (base légale : votre consentement et l&apos;exécution du service).</li>
              <li>Afficher vos publications, vos candidatures et vos échanges avec les autres membres.</li>
              <li>Vérifier les comptes experts et organisations pour protéger la communauté.</li>
              <li>Modérer les contenus et traiter les signalements.</li>
              <li>Répondre à vos messages et améliorer la plateforme.</li>
            </ul>
          ),
        },
        {
          titre: "Données sensibles",
          contenu: (
            <p>
              La loi n° 2008-12 encadre strictement les données de santé. Nous ne traitons votre type de handicap
              qu&apos;avec votre consentement explicite, donné en le renseignant vous-même. Vous pouvez le modifier ou le
              supprimer à tout moment depuis votre profil. Il n&apos;est jamais vendu, ni partagé avec des employeurs ou
              des tiers.
            </p>
          ),
        },
        {
          titre: "Qui peut voir vos données",
          contenu: (
            <ul>
              <li><strong>Les autres membres</strong> voient votre nom, votre photo, votre rôle et vos publications. Votre e-mail et votre type de handicap restent privés.</li>
              <li><strong>Le recruteur</strong> auteur d&apos;une offre à laquelle vous postulez, une fois vérifié par Nio Far, reçoit votre nom, votre message et votre CV, avec votre accord. Aucun autre membre ni administrateur ne peut ouvrir votre CV depuis la plateforme.</li>
              <li><strong>Les modérateurs et administrateurs</strong> de Nio Far, uniquement pour la modération et le support.</li>
              <li><strong>Nos prestataires techniques</strong>, qui hébergent ou acheminent les données pour notre compte (hébergement du site et de la base de données, envoi d&apos;e-mails, stockage des photos, formulaire de contact). Certains sont situés hors du Sénégal ; nous les choisissons pour leurs garanties de sécurité, conformément aux règles de la loi sur les transferts de données.</li>
            </ul>
          ),
        },
        {
          titre: "Micro et lecture à voix haute",
          contenu: (
            <ul>
              <li><strong>Assistant vocal (facultatif)</strong> : le micro ne s&apos;ouvre que si vous l&apos;activez. Votre voix est transformée en texte par le service de votre navigateur (par exemple Google, Apple ou Microsoft), selon ses propres règles. Nio Far ne reçoit et ne conserve aucun enregistrement. Vous pouvez aussi écrire vos commandes, sans micro.</li>
              <li><strong>Lecteur d&apos;écran</strong> : la lecture utilise en priorité une voix installée sur votre appareil. S&apos;il n&apos;en existe pas en français, une voix en ligne de votre navigateur peut lire les pages publiques, mais jamais la messagerie, le profil ni les espaces personnels.</li>
            </ul>
          ),
        },
        {
          titre: "Durée de conservation",
          contenu: (
            <ul>
              <li>Données du compte : tant que le compte est actif, puis supprimées dans un délai de 12 mois après sa fermeture.</li>
              <li>CV : 6 mois après l&apos;envoi, puis effacé. Il l&apos;est aussi dès que vous retirez votre candidature, ou si l&apos;offre ou votre compte est supprimé.</li>
              <li>Messages de contact : 12 mois au plus.</li>
              <li>Contenus signalés : le temps nécessaire au traitement du signalement.</li>
            </ul>
          ),
        },
        {
          titre: "Sécurité",
          contenu: (
            <p>
              Les échanges avec le site sont chiffrés (HTTPS), les mots de passe sont hachés, les CV sont chiffrés, et l&apos;accès aux
              données est limité aux personnes qui en ont besoin. En cas de violation de données, nous prendrons les
              mesures nécessaires et informerons les personnes concernées et l&apos;autorité de contrôle comme la loi le prévoit.
            </p>
          ),
        },
        {
          titre: "Vos droits",
          contenu: (
            <>
              <p>Conformément à la loi n° 2008-12, vous disposez des droits suivants :</p>
              <ul>
                <li><strong>Droit d&apos;information</strong> sur l&apos;utilisation de vos données (cette page).</li>
                <li><strong>Droit d&apos;accès</strong> : obtenir une copie de vos données.</li>
                <li><strong>Droit de rectification et de suppression</strong> : corriger ou effacer vos données, et fermer votre compte.</li>
                <li><strong>Droit d&apos;opposition</strong> : vous opposer, pour un motif légitime, à un traitement.</li>
              </ul>
              <p>
                Pour exercer ces droits, contactez-nous par le formulaire de contact ou par téléphone. Nous répondons
                dans un délai d&apos;un mois. Si vous estimez que vos droits ne sont pas respectés, vous pouvez saisir la{" "}
                <strong>Commission de protection des données personnelles (CDP)</strong> du Sénégal.
              </p>
            </>
          ),
        },
        {
          titre: "Mineurs",
          contenu: (
            <p>
              La plateforme s&apos;adresse aux personnes de 18 ans et plus. Un mineur peut l&apos;utiliser avec
              l&apos;accord et sous la responsabilité de ses parents ou de son tuteur.
            </p>
          ),
        },
        {
          titre: "Modifications",
          contenu: (
            <p>
              Nous pouvons faire évoluer cette politique, notamment pour suivre l&apos;évolution de la loi sénégalaise.
              La date de mise à jour figure en haut de la page ; en cas de changement important, nous vous en informerons
              sur la plateforme.
            </p>
          ),
        },
      ]}
    />
  );
}
