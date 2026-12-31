/**
 * Compréhension des phrases dites à l'assistant vocal.
 * Module pur (ni navigateur, ni React) : testé dans e2e/commandes-vocales.spec.ts.
 */

export type ActionLecture = "page" | "pause" | "reprendre" | "stop" | "suivant" | "precedent" | "plus-vite" | "moins-vite";
export type ActionDefilement = "haut" | "bas" | "debut" | "fin";
export type ActionAffichage = "agrandir" | "reduire" | "contraste-on" | "contraste-off" | "espacement-on" | "espacement-off" | "reinitialiser";

export type Destination = { href: string; nom: string };

export type Commande =
  | { type: "aller"; destination: Destination }
  | { type: "espace" }
  | { type: "retour" }
  | { type: "lecture"; action: ActionLecture }
  | { type: "defiler"; action: ActionDefilement }
  | { type: "affichage"; action: ActionAffichage }
  | { type: "chercher"; texte: string; destination: Destination | null }
  | { type: "ecrire"; texte: string }
  | { type: "activer"; cible: string }
  | { type: "lecteur"; actif: boolean }
  | { type: "deconnexion" }
  | { type: "position" }
  | { type: "aide" }
  | { type: "fermer" }
  | { type: "oui" }
  | { type: "non" }
  | { type: "inconnue"; texte: string };

/** Minuscules, sans accents ni ponctuation. */
export function normaliser(texte: string): string {
  return texte
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/œ/g, "oe")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const DESTINATIONS: Array<Destination & { mots: string[] }> = [
  { href: "/", nom: "Accueil", mots: ["accueil", "page d accueil"] },
  { href: "/forum", nom: "Forum", mots: ["forum", "forums", "communaute", "discussions"] },
  { href: "/medias", nom: "Médias", mots: ["medias", "media", "podcast", "podcasts", "galerie", "photos"] },
  { href: "/emploi", nom: "Emploi", mots: ["emploi", "emplois", "offres", "offres d emploi", "offre d emploi", "travail"] },
  { href: "/education", nom: "Éducation", mots: ["education", "guides", "ressources", "experts", "formation", "formations"] },
  { href: "/agenda", nom: "Agenda", mots: ["agenda", "calendrier", "evenements", "evenement"] },
  { href: "/articles", nom: "Articles", mots: ["articles", "article", "actualites", "actualite"] },
  { href: "/recherche", nom: "Recherche", mots: ["recherche", "recherche avancee", "tout le site", "tout", "site", "partout"] },
  { href: "/services", nom: "Services", mots: ["services", "service", "droits", "mes droits", "services et droits", "annuaire"] },
  { href: "/temoignages", nom: "Témoignages", mots: ["temoignages", "temoignage", "histoires"] },
  { href: "/messages", nom: "Messagerie", mots: ["messages", "mes messages", "messagerie", "ma messagerie"] },
  { href: "/profil", nom: "Mon profil", mots: ["profil", "mon profil"] },
  { href: "/dashboard/candidatures", nom: "Mes candidatures", mots: ["candidatures", "mes candidatures"] },
  { href: "/connexion", nom: "Connexion", mots: ["connexion", "me connecter", "se connecter", "connecte moi", "page de connexion"] },
  { href: "/inscription", nom: "Inscription", mots: ["inscription", "m inscrire", "creer un compte", "creer mon compte"] },
  { href: "/confidentialite", nom: "Politique de confidentialité", mots: ["confidentialite", "politique de confidentialite"] },
  { href: "/conditions", nom: "Conditions d'utilisation", mots: ["conditions", "conditions d utilisation"] },
];

const ARTICLES = /^(?:(?:a|au|aux|dans|sur|vers|chez|la|le|les|l|de|des|du|page|rubrique|section|partie)\s+)+/;

/** Retrouve une page du site d'après son nom dit à voix haute. */
export function trouverDestination(texte: string): Destination | null {
  const complet = normaliser(texte);
  const court = complet.replace(ARTICLES, "");
  const d = DESTINATIONS.find((x) => x.mots.includes(complet) || x.mots.includes(court));
  return d ? { href: d.href, nom: d.nom } : null;
}

const POLITESSE_DEBUT = /^(?:(?:bonjour|ok|alors|euh|assistant|nio far|s['’ ]?il (?:te|vous) pla[iî]t|est-ce que tu peux|peux[- ]tu|pouvez[- ]vous|tu peux|je veux|je voudrais|j['’]aimerais)[\s,]+)+/i;
const POLITESSE_FIN = /[\s,]*(?:s['’ ]?il (?:te|vous) pla[iî]t|merci)?[\s.!?]*$/i;

/** Phrases exactes (après normalisation). */
const PHRASES: Array<[RegExp, Commande]> = [
  [/^(oui|confirme|confirmer|je confirme|d accord|vas y)$/, { type: "oui" }],
  [/^(non|annule|annuler|laisse tomber)$/, { type: "non" }],
  [/^(aide|aide moi|que puis je dire|qu est ce que je peux dire|quelles commandes|commandes|liste des commandes)$/, { type: "aide" }],
  [/^(ou suis je|quelle page|sur quelle page suis je|c est quelle page)$/, { type: "position" }],
  [/^(ferme|fermer|ferme toi|ferme l assistant|fermer l assistant|au revoir)$/, { type: "fermer" }],
  [/^(deconnexion|deconnecte moi|me deconnecter|se deconnecter)$/, { type: "deconnexion" }],
  [/^(retour|reviens|retourne|revenir)( en arriere)?$|^page precedente$/, { type: "retour" }],
  [/^(active|activer|allume|lance) (le )?(lecteur d ecran|lecteur|mode lecture)$/, { type: "lecteur", actif: true }],
  [/^(desactive|desactiver|eteins|arrete) (le )?(lecteur d ecran|lecteur|mode lecture)$/, { type: "lecteur", actif: false }],
  [/^(pause|mets en pause|fais une pause)$/, { type: "lecture", action: "pause" }],
  [/^(reprends|reprendre|reprend|continue|continuer)( la lecture)?$/, { type: "lecture", action: "reprendre" }],
  [/^(stop|arrete|arreter|silence|tais toi)( de lire| la lecture)?$/, { type: "lecture", action: "stop" }],
  [/^(suivant|passage suivant|paragraphe suivant)$/, { type: "lecture", action: "suivant" }],
  [/^(precedent|passage precedent|paragraphe precedent|repete|repeter)$/, { type: "lecture", action: "precedent" }],
  [/^(lis |parle |lire )?plus vite$|^accelere$/, { type: "lecture", action: "plus-vite" }],
  [/^(lis |parle |lire )?(plus lentement|moins vite)$|^ralentis$/, { type: "lecture", action: "moins-vite" }],
  [/^(lis|lire|lit|lis moi|lecture)( de)?( la| cette)?( page| l ecran| tout| le contenu)?$/, { type: "lecture", action: "page" }],
  [/^((va|aller|remonte|monte|retourne) )?(tout )?en haut( de la page)?$|^haut de( la)? page$/, { type: "defiler", action: "debut" }],
  [/^((va|aller|descends|descend) )?(tout )?en bas( de la page)?$|^bas de( la)? page$/, { type: "defiler", action: "fin" }],
  [/^(descends|descend|descendre|plus bas|defile)( la page| un peu)?$/, { type: "defiler", action: "bas" }],
  [/^(monte|monter|remonte|remonter|plus haut)( la page| un peu)?$/, { type: "defiler", action: "haut" }],
  [/^(agrandis|agrandir|augmente|grossis)( le| la taille du)? textes?$|^(texte )?plus (grand|gros)$|^agrandis$/, { type: "affichage", action: "agrandir" }],
  [/^(reduis|reduire|diminue)( le| la taille du)? textes?$|^(texte )?plus petit$|^reduis$/, { type: "affichage", action: "reduire" }],
  [/^(desactive|enleve|retire|desactiver) (le )?contraste( eleve)?$/, { type: "affichage", action: "contraste-off" }],
  [/^((active|mets|activer|augmente) )?(le )?contraste( eleve)?$/, { type: "affichage", action: "contraste-on" }],
  [/^(desactive|enleve|retire|desactiver) (l )?espacement( des lettres)?$/, { type: "affichage", action: "espacement-off" }],
  [/^((active|mets|activer|augmente) )?(l )?espacement( des lettres)?$/, { type: "affichage", action: "espacement-on" }],
  [/^(reinitialise|remets)( l)? affichage( normal)?$|^affichage normal$/, { type: "affichage", action: "reinitialiser" }],
  [/^(ouvre |va |aller |affiche )?(a |sur |dans )?(mon |le )?(espace|tableau de bord|dashboard)( personnel)?$/, { type: "espace" }],
];

export function interpreter(phrase: string): Commande {
  const brut = phrase.trim().replace(POLITESSE_DEBUT, "").replace(POLITESSE_FIN, "").trim();
  const n = normaliser(brut);
  if (!n) return { type: "inconnue", texte: phrase.trim() };

  // « écris … » d'abord : le texte dicté peut contenir n'importe quel autre ordre.
  const ecrire = brut.match(/^(?:[ée]cri(?:s|t|re|vez)|dicte)\s+(.+)$/i);
  if (ecrire) return { type: "ecrire", texte: ecrire[1].trim() };

  const chercher = brut.match(/^(?:re)?cherche(?:r|z)?(?:[- ]moi)?\s+(.+)$/i) ?? brut.match(/^trouve(?:r|z)?(?:[- ]moi)?\s+(.+)$/i);
  if (chercher) {
    const reste = chercher[1].trim();
    // « cherche comptable dans les offres » : la fin n'est une page que si on la reconnaît.
    const ou = reste.match(/^(.+)\s+(?:dans|sur|parmi)\s+(.+)$/i) ?? reste.match(/^(.+)\s+(partout)$/i);
    const destination = ou ? trouverDestination(ou[2]) : null;
    return { type: "chercher", texte: (ou && destination ? ou[1] : reste).trim(), destination };
  }

  for (const [motif, commande] of PHRASES) if (motif.test(n)) return commande;

  const directe = trouverDestination(n);
  if (directe) return { type: "aller", destination: directe };

  const verbe = n.match(/^(?:va|vas|aller|ouvre|ouvrir|affiche|afficher|montre moi|montre|emmene moi|clique|cliquer|clic|appuie|appuyer|active|activer|choisis|selectionne)(?:\s+(?:sur|a|au|aux|dans|vers))?\s+(.+)$/);
  if (verbe) {
    const clic = /^(clique|cliquer|clic|appuie|appuyer|choisis|selectionne)/.test(n);
    const destination = clic ? null : trouverDestination(verbe[1]);
    if (destination) return { type: "aller", destination };
    return { type: "activer", cible: verbe[1].replace(/^(?:(?:le|la|les|l|bouton|lien|champ|case)\s+)+/, "") };
  }
  return { type: "inconnue", texte: brut };
}

/** Rubriques sans champ de recherche : on passe par la recherche du site, filtrée sur leur contenu. */
const TYPE_RECHERCHE: Record<string, string> = { "/agenda": "evenement", "/articles": "article" };

/** Adresse de la recherche du site, ou `null` si la rubrique a sa propre recherche. */
export function adresseRecherche(texte: string, destination: Destination | null): string | null {
  const type = destination ? TYPE_RECHERCHE[destination.href] : undefined;
  if (destination && !type && destination.href !== "/recherche") return null;
  const p = new URLSearchParams({ q: texte.slice(0, 100) });
  if (type) p.set("type", type);
  return `/recherche?${p}`;
}

/** Actions qui envoient, publient ou suppriment : l'assistant demande « oui » avant. */
export function demandeConfirmation(nom: string): boolean {
  return /\b(supprim|effac|envo|publi|post(?:er|ule)|candidat|deconnect|signal|partag|valid|confirm|enregistr|bloqu|refus|approuv|rejet|cree|creer|soumet|retir|fermer mon compte)/.test(normaliser(nom));
}
