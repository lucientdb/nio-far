/*
 * Service worker de Nio Far : consultation du site sans connexion.
 *
 * RÈGLE DE CONFIDENTIALITÉ : beaucoup de personnes partagent un téléphone ou un poste
 * de cybercafé. On ne garde sur l'appareil QUE les pages et les données publiques
 * listées ci-dessous (PAGES, FICHES, DONNEES et COLLECTIONS). Tout le reste passe par le réseau sans être
 * enregistré : messages, profil, tableaux de bord, candidatures et CV, forum,
 * témoignages, notifications. Aucun envoi n'est mis en attente sur l'appareil.
 *
 * Pour rendre une nouvelle page publique disponible hors ligne : l'ajouter à PAGES.
 * Pour une nouvelle lecture publique : l'ajouter à DONNEES avec la liste des champs à garder.
 * Pour une liste filtrée par le serveur, avec une page par élément : COLLECTIONS et FICHES.
 * Si ces listes changent, augmenter VERSION : l'ancien contenu est alors effacé.
 */
const VERSION = "v3";
const PREFIXE = "niofar-";
const CACHE_PAGES = `${PREFIXE}pages-${VERSION}`;
const CACHE_FICHIERS = `${PREFIXE}fichiers-${VERSION}`;
const CACHE_DONNEES = `${PREFIXE}donnees-${VERSION}`;
const CACHES = [CACHE_PAGES, CACHE_FICHIERS, CACHE_DONNEES];

const PAGE_HORS_LIGNE = "/hors-ligne";
const PAGES = [
  PAGE_HORS_LIGNE,
  "/",
  "/services",
  "/education",
  "/emploi",
  "/agenda",
  "/articles",
  "/confidentialite",
  "/conditions",
];
const IMAGES = ["/logo.png"];

/**
 * Pages d'un seul élément (/agenda/12). Elles ne diffèrent que par leur numéro : on garde un seul
 * modèle par rubrique, demandé avec un numéro fictif que l'on remplace au moment de l'afficher.
 */
const NUMERO_MODELE = "987654321";
const FICHES = { "/agenda": "/api/evenements", "/articles": "/api/articles" };
const MODELES = Object.keys(FICHES).map((rubrique) => `${rubrique}/${NUMERO_MODELE}`);

/** Lectures publiques gardées, avec les seuls champs enregistrés sur l'appareil. */
const DONNEES = {
  "/api/annuaire-services": [
    "id", "nom", "sigle", "categorie", "description", "missions", "contact", "villes", "horaires", "gratuit", "cree_le",
  ],
  "/api/ressources": ["id", "titre", "description", "categorie", "duree", "niveau", "lien", "cree_le"],
  // L'identité de la personne qui publie n'est pas gardée (seulement son numéro, voir reduire)
  "/api/jobs": [
    "id", "titre", "entreprise", "description", "lieu", "type_contrat", "est_actif", "expire_le", "cree_le", "auteur",
  ],
  "/api/stats/public": [
    "users_count", "posts_count", "jobs_count", "temoignages_count", "experts_count", "podcasts_count",
    "forums_count", "ressources_count", "services_count", "photos_count", "evenements_count", "articles_count",
  ],
};

/**
 * Listes que le serveur filtre et pagine. On en garde les éléments publiés, et on répond
 * hors ligne aux mêmes demandes (liste filtrée, villes, fiche) à partir de cette copie.
 * Elles sont toujours demandées sans session : un auteur ou un administrateur reçoit aussi
 * des contenus non publiés, qui ne doivent pas rester sur l'appareil.
 */
const COLLECTIONS = {
  "/api/evenements": {
    champs: [
      "id", "titre", "description", "categorie", "debut", "fin", "lieu", "ville", "en_ligne", "gratuit",
      "organisateur", "lien", "accessibilite", "statut", "auteur", "cree_le",
    ],
    charger: async () => (await lireJson("/api/evenements/?periode=a_venir&limit=50")).items,
    repondre: repondreEvenements,
  },
  "/api/articles": {
    // Sans image_url : les images ne sont pas gardées
    champs: ["id", "titre", "resume", "contenu", "categorie", "statut", "publie_le", "auteur", "cree_le"],
    charger: async () => {
      const articles = [];
      for (const { id } of (await lireJson("/api/articles/?limit=12")).items) {
        articles.push(await lireJson(`/api/articles/${id}`)); // la liste ne contient pas le texte
      }
      return articles;
    },
    repondre: repondreArticles,
  },
};

const EN_TETE_DATE = "x-niofar-enregistre";
const CLE_SYNCHRO = "/__synchro";
const DELAI_PAGE = 3000;
const DELAI_DONNEES = 5000;
const JOUR = 24 * 60 * 60 * 1000;
const INTERVALLE_SYNCHRO = JOUR / 2;
const AGE_MAX_DONNEES = 30 * JOUR;

const sansBarre = (chemin) => (chemin.length > 1 ? chemin.replace(/\/+$/, "") : chemin);

// ---------- Enregistrement ----------

/** Fichiers /_next/static cités dans une page ou une feuille de style. */
function fichiersCites(texte, base) {
  const trouves = new Set();
  for (const [lien] of texte.matchAll(/\/_next\/static\/[^"'\\\s()<>&]+/g)) {
    trouves.add(new URL(lien, self.location.origin).href);
  }
  for (const [, lien] of texte.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) {
    const url = new URL(lien, base);
    if (url.origin === self.location.origin && url.pathname.startsWith("/_next/static/")) trouves.add(url.href);
  }
  return [...trouves];
}

async function garderFichiers(liens) {
  const cache = await caches.open(CACHE_FICHIERS);
  await Promise.all(
    liens.map(async (lien) => {
      const { pathname } = new URL(lien);
      if (await cache.match(pathname)) return;
      const reponse = await fetch(lien);
      if (!reponse.ok) throw new Error(`Fichier indisponible : ${pathname}`);
      if (pathname.endsWith(".css")) {
        await garderFichiers(fichiersCites(await reponse.clone().text(), lien));
      }
      await cache.put(pathname, reponse);
    })
  );
}

/** Garde une page seulement une fois tous ses fichiers enregistrés : jamais de page à moitié. */
async function garderPage(chemin, reponse) {
  if (!reponse.ok || reponse.redirected) return;
  const html = await reponse.clone().text();
  await garderFichiers(fichiersCites(html, self.location.origin));
  const cache = await caches.open(CACHE_PAGES);
  await cache.put(chemin, reponse);
}

function reduire(element, champs) {
  const garde = {};
  for (const champ of champs) if (champ in element) garde[champ] = element[champ];
  if (garde.auteur) garde.auteur = { id: garde.auteur.id, nom: "", prenom: "" };
  return garde;
}

async function garderDonnees(chemin, reponse) {
  if (!reponse.ok) return;
  const champs = DONNEES[chemin];
  const contenu = await reponse.json();
  const reduit = Array.isArray(contenu) ? contenu.map((e) => reduire(e, champs)) : reduire(contenu, champs);
  const cache = await caches.open(CACHE_DONNEES);
  await cache.put(chemin, reponseJson(reduit, new Date().toISOString()));
}

const reponseJson = (contenu, date) =>
  new Response(JSON.stringify(contenu), { headers: { "Content-Type": "application/json", [EN_TETE_DATE]: date } });

async function lireJson(adresse) {
  const reponse = await fetch(adresse, { credentials: "omit" });
  if (!reponse.ok) throw new Error(`Lecture impossible : ${adresse}`);
  return reponse.json();
}

const chargements = new Map();

/** Enregistre une collection si la copie manque ou a plus d'une demi-journée. */
function garderCollection(chemin) {
  if (!chargements.has(chemin)) {
    const chargement = (async () => {
      const copie = await donneesGardees(chemin);
      if (copie && Date.now() - Date.parse(copie.headers.get(EN_TETE_DATE)) < INTERVALLE_SYNCHRO) return;
      const { champs, charger } = COLLECTIONS[chemin];
      const elements = (await charger()).filter((e) => e.statut === "publie").map((e) => reduire(e, champs));
      const cache = await caches.open(CACHE_DONNEES);
      await cache.put(chemin, reponseJson(elements, new Date().toISOString()));
    })().finally(() => chargements.delete(chemin));
    chargements.set(chemin, chargement);
  }
  return chargements.get(chemin);
}

async function donneesGardees(chemin) {
  const cache = await caches.open(CACHE_DONNEES);
  const reponse = await cache.match(chemin);
  if (!reponse) return undefined;
  if (Date.now() - Date.parse(reponse.headers.get(EN_TETE_DATE)) > AGE_MAX_DONNEES) {
    await cache.delete(chemin);
    return undefined;
  }
  return reponse;
}

/** Supprime les fichiers des anciennes versions du site, que plus aucune page gardée ne cite. */
async function nettoyerFichiers() {
  const pages = await caches.open(CACHE_PAGES);
  const fichiers = await caches.open(CACHE_FICHIERS);
  const utiles = new Set(IMAGES);
  const ajouter = (liens) => liens.forEach((lien) => utiles.add(new URL(lien).pathname));
  for (const requete of await pages.keys()) {
    ajouter(fichiersCites(await (await pages.match(requete)).text(), self.location.origin));
  }
  for (const chemin of [...utiles].filter((c) => c.endsWith(".css"))) {
    const css = await fichiers.match(chemin);
    if (css) ajouter(fichiersCites(await css.text(), self.location.origin + chemin));
  }
  for (const requete of await fichiers.keys()) {
    if (!utiles.has(new URL(requete.url).pathname)) await fichiers.delete(requete);
  }
}

let synchroEnCours = null;

/** Prépare toutes les pages et données publiques, au plus deux fois par jour. */
async function synchroniser() {
  const donnees = await caches.open(CACHE_DONNEES);
  const derniere = await donnees.match(CLE_SYNCHRO);
  if (derniere && Date.now() - Number(await derniere.text()) < INTERVALLE_SYNCHRO) return;

  // Une page après l'autre, pour ne pas occuper toute une connexion faible.
  // Sans en-tête Authorization : le serveur répond comme à un visiteur anonyme.
  for (const chemin of Object.keys(DONNEES)) {
    await garderDonnees(chemin, await fetch(chemin, { credentials: "omit" }));
  }
  for (const chemin of Object.keys(COLLECTIONS)) {
    await garderCollection(chemin).catch(() => {}); // réessayé à la prochaine lecture
  }
  for (const chemin of [...PAGES, ...MODELES]) {
    await garderPage(chemin, await fetch(chemin, { credentials: "omit", cache: "no-cache" }));
  }
  await garderFichiers(IMAGES.map((i) => self.location.origin + i));
  await nettoyerFichiers();
  await donnees.put(CLE_SYNCHRO, new Response(String(Date.now())));
}

// ---------- Réponses ----------

/** Réseau d'abord ; la copie gardée prend le relais si le réseau échoue ou dépasse le délai. */
async function reseauPuisCopie(reseau, copie, delai) {
  if (!copie) return reseau;
  let minuteur;
  const attente = new Promise((resoudre) => {
    minuteur = setTimeout(() => resoudre(copie), delai);
  });
  try {
    const reponse = await Promise.race([reseau, attente]);
    return reponse.status >= 500 ? copie : reponse;
  } catch {
    return copie;
  } finally {
    clearTimeout(minuteur);
  }
}

function repondreEtGarder(event, chemin, copiePromise, garder, delai) {
  const reseau = fetch(event.request);
  // Le clone est pris avant que la page ne lise la réponse
  const aGarder = reseau.then((r) => r.clone());
  event.waitUntil(aGarder.then((r) => garder(chemin, r)).catch(() => {}));
  return copiePromise.then((copie) => reseauPuisCopie(reseau, copie, delai));
}

// ---------- Collections ----------

/** Applique skip et limit comme le serveur. */
function paginer(elements, filtres, limiteParDefaut) {
  const debut = Number(filtres.skip ?? 0);
  return { total: elements.length, items: elements.slice(debut, debut + Number(filtres.limit ?? limiteParDefaut)) };
}

/** undefined = la copie ne permet pas de répondre ; la page affiche alors son message d'erreur. */
function repondreEvenements(evenements, suite, filtres) {
  if (suite === "villes") {
    return [...new Set(evenements.map((e) => e.ville).filter(Boolean))].sort((a, b) => a.localeCompare(b, "fr"));
  }
  const { periode = "a_venir", du, au, categorie, ville, en_ligne, gratuit, accessibilite, skip, limit, ...inconnus } =
    filtres;
  // Seuls les événements à venir sont gardés
  if (suite || Object.keys(inconnus).length || periode === "passes") return undefined;
  if (au && Date.parse(au) < Date.now()) return undefined;
  const retenus = evenements.filter(
    (e) =>
      (periode !== "a_venir" || Date.parse(e.fin) >= Date.now()) &&
      (!du || Date.parse(e.fin) >= Date.parse(du)) &&
      (!au || Date.parse(e.debut) < Date.parse(au)) &&
      (!categorie || e.categorie === categorie) &&
      (!ville || e.ville?.toLowerCase() === ville.trim().toLowerCase()) &&
      (!en_ligne || String(e.en_ligne) === en_ligne) &&
      (!gratuit || String(e.gratuit) === gratuit) &&
      (!accessibilite || e.accessibilite.includes(accessibilite))
  );
  return paginer(retenus, { skip, limit }, 20);
}

function repondreArticles(articles, suite, filtres) {
  const { categorie, exclure, skip, limit, ...inconnus } = filtres;
  if (suite || Object.keys(inconnus).length) return undefined;
  const retenus = articles.filter(
    (a) => (!categorie || a.categorie === categorie) && (!exclure || String(a.id) !== exclure)
  );
  return paginer(retenus, { skip, limit }, 12);
}

/** Réponse tirée de la copie d'une collection, pour la liste (suite vide) ou un élément (suite = numéro). */
async function copieCollection(chemin, suite, parametres) {
  const copie = await donneesGardees(chemin);
  if (!copie) return undefined;
  const elements = await copie.json();
  const contenu = /^\d+$/.test(suite)
    ? elements.find((e) => String(e.id) === suite)
    : COLLECTIONS[chemin].repondre(elements, suite, Object.fromEntries(parametres));
  return contenu && reponseJson(contenu, copie.headers.get(EN_TETE_DATE));
}

/** Page d'un élément gardé, fabriquée à partir du modèle de sa rubrique. */
async function copieFiche(rubrique, numero) {
  if (!(await copieCollection(FICHES[rubrique], numero, []))) return undefined;
  const modele = await (await caches.open(CACHE_PAGES)).match(`${rubrique}/${NUMERO_MODELE}`);
  if (!modele) return undefined;
  const entetes = new Headers(modele.headers); // garde la politique de sécurité (CSP) de la page
  entetes.delete("content-length");
  entetes.delete("content-encoding");
  return new Response((await modele.text()).replaceAll(NUMERO_MODELE, numero), { headers: entetes });
}

/** Sépare « /agenda/12 » en ["/agenda", "12"] si le début figure dans la table. */
function decouper(chemin, table) {
  const base = Object.keys(table).find((b) => chemin === b || chemin.startsWith(`${b}/`));
  return base && [base, chemin.slice(base.length + 1)];
}

async function pageHorsLigne() {
  const cache = await caches.open(CACHE_PAGES);
  return (await cache.match(PAGE_HORS_LIGNE)) || Response.error();
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    fetch(PAGE_HORS_LIGNE, { credentials: "omit", cache: "no-cache" })
      .then((r) => garderPage(PAGE_HORS_LIGNE, r))
      .then(() => garderFichiers(IMAGES.map((i) => self.location.origin + i)))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((noms) =>
        Promise.all(noms.filter((n) => n.startsWith(PREFIXE) && !CACHES.includes(n)).map((n) => caches.delete(n)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data?.type !== "SYNCHRONISER") return;
  synchroEnCours ??= synchroniser()
    .catch(() => {}) // réessayé à la prochaine visite
    .finally(() => {
      synchroEnCours = null;
    });
  event.waitUntil(synchroEnCours);
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  const chemin = sansBarre(url.pathname);

  if (request.mode === "navigate") {
    const fiche = decouper(chemin, FICHES);
    if (fiche && /^\d+$/.test(fiche[1])) {
      event.respondWith(
        copieFiche(...fiche)
          .then((copie) => reseauPuisCopie(fetch(request), copie, DELAI_PAGE))
          .catch(pageHorsLigne)
      );
    } else if (PAGES.includes(chemin)) {
      const copie = caches.open(CACHE_PAGES).then((c) => c.match(chemin));
      event.respondWith(
        repondreEtGarder(event, chemin, copie, garderPage, DELAI_PAGE).catch(pageHorsLigne)
      );
    } else {
      event.respondWith(fetch(request).catch(pageHorsLigne));
    }
    return;
  }

  // Lectures publiques sans filtre : les pages filtrent elles-mêmes la liste complète
  if (Object.hasOwn(DONNEES, chemin) && !url.search) {
    event.respondWith(repondreEtGarder(event, chemin, donneesGardees(chemin), garderDonnees, DELAI_DONNEES));
    return;
  }

  const collection = decouper(chemin, COLLECTIONS);
  if (collection) {
    const [base, suite] = collection;
    if (suite && suite !== "villes" && !/^\d+$/.test(suite)) return; // /me, /12/calendrier.ics : jamais gardés
    const reseau = fetch(request);
    event.waitUntil(reseau.then((r) => r.ok && garderCollection(base)).catch(() => {}));
    event.respondWith(
      copieCollection(base, suite, url.searchParams).then((copie) => reseauPuisCopie(reseau, copie, DELAI_DONNEES))
    );
    return;
  }

  if (url.pathname.startsWith("/_next/static/") || IMAGES.includes(url.pathname)) {
    event.respondWith(
      caches
        .open(CACHE_FICHIERS)
        .then((c) => c.match(url.pathname))
        .then((copie) => copie || fetch(request))
    );
  }
});
