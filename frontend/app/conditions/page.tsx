import type { Metadata } from "next";
import Link from "next/link";
import LegalPage from "@/components/LegalPage";

export const metadata: Metadata = {
  title: "Conditions d'utilisation — Nio Far",
  description: "Règles d'utilisation de la plateforme Nio Far.",
};

export default function ConditionsPage() {
  return (
    <LegalPage
      titre="Conditions d'utilisation"
      miseAJour="19 décembre 2026"
      intro={
        <p>
          Ces conditions fixent les règles d&apos;utilisation de Nio Far, plateforme d&apos;inclusion pour les
          personnes en situation de handicap au Sénégal. En créant un compte ou en utilisant le site, vous les acceptez.
          Elles s&apos;appliquent dans le respect du droit sénégalais, notamment de la loi n° 2008-08 du 25 janvier 2008
          sur les transactions électroniques, de la loi n° 2008-11 du 25 janvier 2008 sur la cybercriminalité et de la
          loi n° 2008-12 du 25 janvier 2008 sur la protection des données personnelles.
        </p>
      }
      sections={[
        {
          titre: "Objet du service",
          contenu: (
            <p>
              Nio Far propose gratuitement des ressources éducatives, un forum d&apos;échanges, des offres d&apos;emploi,
              des médias, des témoignages et un annuaire de structures d&apos;aide. La plateforme est actuellement en
              <strong> version de test</strong> : des fonctionnalités peuvent changer ou être momentanément indisponibles.
            </p>
          ),
        },
        {
          titre: "Compte",
          contenu: (
            <ul>
              <li>Vous devez fournir des informations exactes et garder votre mot de passe secret.</li>
              <li>Vous êtes responsable de l&apos;activité de votre compte. Prévenez-nous si vous pensez qu&apos;il a été utilisé par quelqu&apos;un d&apos;autre.</li>
              <li>Les comptes expert, entreprise et ONG peuvent être soumis à une vérification avant d&apos;accéder à certaines fonctions.</li>
              <li>Vous pouvez fermer votre compte à tout moment en nous contactant.</li>
            </ul>
          ),
        },
        {
          titre: "Règles de conduite",
          contenu: (
            <>
              <p>Nio Far est un espace bienveillant. Il est interdit de publier ou d&apos;envoyer :</p>
              <ul>
                <li>des propos discriminatoires, injurieux, menaçants ou moqueurs, notamment envers les personnes en situation de handicap ;</li>
                <li>du harcèlement, des contenus violents, pornographiques ou illégaux ;</li>
                <li>les données personnelles d&apos;autrui sans son accord (photos, numéros, adresses, informations de santé) ;</li>
                <li>de fausses offres d&apos;emploi, des arnaques, de la publicité non sollicitée ;</li>
                <li>des contenus qui portent atteinte aux droits d&apos;auteur d&apos;autrui.</li>
              </ul>
              <p>Certains actes, comme l&apos;usurpation d&apos;identité ou l&apos;accès frauduleux à un système, sont aussi punis par la loi sur la cybercriminalité.</p>
            </>
          ),
        },
        {
          titre: "Modération",
          contenu: (
            <p>
              Les publications peuvent être relues avant ou après leur mise en ligne. Chacun peut signaler un contenu.
              Nio Far peut retirer un contenu contraire à ces conditions et suspendre ou fermer un compte en cas
              d&apos;abus, après avertissement sauf en cas de manquement grave.
            </p>
          ),
        },
        {
          titre: "Offres d'emploi et candidatures",
          contenu: (
            <p>
              Les offres sont publiées par des entreprises et des ONG, sous leur responsabilité. Nio Far facilite la mise
              en relation mais n&apos;est pas partie au contrat de travail. Ne communiquez jamais d&apos;argent pour
              obtenir un emploi et signalez toute offre suspecte. Les employeurs s&apos;engagent à ne pas discriminer les
              candidats en raison de leur handicap.
            </p>
          ),
        },
        {
          titre: "Informations et ressources",
          contenu: (
            <p>
              Les ressources, l&apos;annuaire des structures et les réponses des experts sont fournis à titre
              d&apos;information. Ils ne remplacent pas un avis médical, juridique ou professionnel personnalisé.
              Vérifiez les informations auprès des structures concernées avant de vous déplacer.
            </p>
          ),
        },
        {
          titre: "Vos contenus",
          contenu: (
            <p>
              Vous restez propriétaire de ce que vous publiez. Vous autorisez Nio Far à l&apos;afficher sur la
              plateforme le temps de sa publication. Vous pouvez modifier ou supprimer vos contenus à tout moment.
            </p>
          ),
        },
        {
          titre: "Accessibilité",
          contenu: (
            <p>
              Nous travaillons à rendre le site utilisable par tous : navigation au clavier, contrastes, réglages
              d&apos;affichage. Si une page vous pose problème, signalez-le-nous : c&apos;est une priorité.
            </p>
          ),
        },
        {
          titre: "Responsabilité",
          contenu: (
            <p>
              Nous faisons notre possible pour que le service soit disponible et sûr, sans pouvoir le garantir en
              permanence, surtout pendant la phase de test. Nio Far n&apos;est pas responsable des contenus publiés par
              les membres ni des échanges entre eux.
            </p>
          ),
        },
        {
          titre: "Données personnelles",
          contenu: (
            <p>
              L&apos;utilisation de vos données est décrite dans la{" "}
              <Link href="/confidentialite" className="text-emerald-700 underline">politique de confidentialité</Link>.
            </p>
          ),
        },
        {
          titre: "Droit applicable et contact",
          contenu: (
            <p>
              Ces conditions sont régies par le droit sénégalais. En cas de litige, nous privilégions une solution
              amiable ; à défaut, les juridictions sénégalaises sont compétentes. Contact :{" "}
              <a href="tel:+221773456712" className="text-emerald-700 underline">+221 77 345 67 12</a> ou le formulaire
              de contact en bas de page.
            </p>
          ),
        },
      ]}
    />
  );
}
