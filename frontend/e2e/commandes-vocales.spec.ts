import { test, expect } from "@playwright/test";
import { adresseRecherche, demandeConfirmation, interpreter } from "../lib/voix/commandes";

// Compréhension des phrases : fonction pure, sans navigateur.
const CAS: Array<[string, Record<string, unknown>]> = [
  ["Ouvre les offres d'emploi", { type: "aller", destination: { href: "/emploi", nom: "Emploi" } }],
  ["Va sur le forum s'il te plaît", { type: "aller", destination: { href: "/forum", nom: "Forum" } }],
  ["Je voudrais aller à la page services.", { type: "aller", destination: { href: "/services", nom: "Services" } }],
  ["Éducation", { type: "aller", destination: { href: "/education", nom: "Éducation" } }],
  ["Ouvre mes messages", { type: "aller", destination: { href: "/messages", nom: "Messagerie" } }],
  ["Ouvre mon espace", { type: "espace" }],
  ["Cherche aide juridique dans les services", { type: "chercher", texte: "aide juridique", destination: { href: "/services", nom: "Services" } }],
  ["Recherche comptable à Thiès", { type: "chercher", texte: "comptable à Thiès", destination: null }],
  ["Cherche travail dans le nord", { type: "chercher", texte: "travail dans le nord", destination: null }],
  ["Ouvre l'agenda", { type: "aller", destination: { href: "/agenda", nom: "Agenda" } }],
  ["Montre-moi les actualités", { type: "aller", destination: { href: "/articles", nom: "Articles" } }],
  ["Cherche bourse dans tout le site", { type: "chercher", texte: "bourse", destination: { href: "/recherche", nom: "Recherche" } }],
  ["Lis la page", { type: "lecture", action: "page" }],
  ["Arrête la lecture", { type: "lecture", action: "stop" }],
  ["Plus lentement", { type: "lecture", action: "moins-vite" }],
  ["Descends", { type: "defiler", action: "bas" }],
  ["Va en bas de la page", { type: "defiler", action: "fin" }],
  ["Agrandis le texte", { type: "affichage", action: "agrandir" }],
  ["Désactive le contraste élevé", { type: "affichage", action: "contraste-off" }],
  ["Active le lecteur d'écran", { type: "lecteur", actif: true }],
  ["Clique sur le bouton Postuler", { type: "activer", cible: "postuler" }],
  ["Clique sur services", { type: "activer", cible: "services" }],
  ["Écris Bonjour, ouvre le forum", { type: "ecrire", texte: "Bonjour, ouvre le forum" }],
  ["Déconnecte-moi", { type: "deconnexion" }],
  ["Où suis-je ?", { type: "position" }],
  ["Aide", { type: "aide" }],
  ["la mer est bleue", { type: "inconnue", texte: "la mer est bleue" }],
];

for (const [phrase, attendu] of CAS) {
  test(`commande vocale : « ${phrase} »`, () => {
    expect(interpreter(phrase)).toEqual(attendu);
  });
}

test("les actions qui envoient ou suppriment demandent confirmation", () => {
  for (const nom of ["Supprimer", "Envoyer", "Publier", "Postuler", "Se déconnecter"]) expect(demandeConfirmation(nom)).toBe(true);
  for (const nom of ["Se connecter", "Filtres", "Nouveau sujet"]) expect(demandeConfirmation(nom)).toBe(false);
});

test("la recherche du site reçoit les mots et la rubrique", () => {
  expect(adresseRecherche("aide & santé", null)).toBe("/recherche?q=aide+%26+sant%C3%A9");
  expect(adresseRecherche("sport", { href: "/agenda", nom: "Agenda" })).toBe("/recherche?q=sport&type=evenement");
  expect(adresseRecherche("comptable", { href: "/emploi", nom: "Emploi" })).toBeNull();
});
