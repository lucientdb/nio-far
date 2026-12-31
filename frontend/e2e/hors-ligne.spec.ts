import { expect, type Page } from "@playwright/test";
import { test } from "./reseau";

const EMAIL = process.env.E2E_USER_EMAIL || "alice@example.com";
const PASSWORD = process.env.E2E_USER_PASSWORD || "Password123";

const PAGES = ["/", "/services", "/education", "/emploi", "/agenda", "/articles", "/confidentialite", "/conditions"];

/** Attend que le service worker ait tout enregistré (la date de synchro est écrite en dernier). */
async function attendreSynchro(page: Page) {
  await expect
    .poll(() => page.evaluate(async () => Boolean(await caches.match("/__synchro"))), { timeout: 25000 })
    .toBe(true);
}

/** Contenu complet des caches : adresses et textes. */
function lireCaches(page: Page) {
  return page.evaluate(async () => {
    const entrees: { url: string; texte: string }[] = [];
    for (const nom of await caches.keys()) {
      const cache = await caches.open(nom);
      for (const requete of await cache.keys()) {
        const url = new URL(requete.url).pathname;
        const reponse = await cache.match(requete);
        entrees.push({ url, texte: url.startsWith("/_next/") ? "" : await reponse!.text() });
      }
    }
    return entrees;
  });
}

test.describe("Version hors ligne", () => {
  test("les pages publiques s'ouvrent sans réseau, même jamais visitées", async ({ page, reseau }) => {
    await page.goto(reseau.url + "/");
    await attendreSynchro(page);
    await reseau.couper();

    for (const chemin of PAGES) {
      const erreurs: string[] = [];
      const noter = (e: Error) => erreurs.push(e.message);
      page.on("pageerror", noter);
      await page.goto(reseau.url + chemin);
      await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
      // Le bandeau vient de React : il prouve que les scripts tournent aussi hors ligne
      await expect(page.getByText("Vous êtes hors ligne.")).toBeVisible();
      page.off("pageerror", noter);
      expect(erreurs, chemin).toEqual([]);
    }
  });

  test("les listes publiques et la navigation par le menu marchent sans réseau", async ({ page, reseau }) => {
    await page.goto(reseau.url + "/");
    await attendreSynchro(page);
    await reseau.couper();

    await page.goto(reseau.url + "/emploi");
    await expect(page.getByText("Offre E2E")).toBeVisible();
    await page.getByRole("link", { name: "Services", exact: true }).first().click();
    await expect(page).toHaveURL(/\/services$/);
    await expect(page.getByText("Fiche de test hors ligne")).toBeVisible();
    await expect(page.getByText(/Informations enregistrées le/)).toBeVisible();
  });

  test("l'agenda et les articles se filtrent et s'ouvrent sans réseau", async ({ page, reseau }) => {
    await page.goto(reseau.url + "/");
    await attendreSynchro(page);
    await reseau.couper();
    const erreurs: string[] = [];
    page.on("pageerror", (e) => erreurs.push(e.message));

    await page.goto(reseau.url + "/agenda");
    const atelier = page.getByRole("link", { name: /Atelier de langue des signes/ });
    await expect(atelier).toBeVisible();
    await page.getByLabel("Catégorie").selectOption("sport");
    await expect(page.getByText("Aucun événement ne correspond à ces filtres.")).toBeVisible();
    await page.getByLabel("Catégorie").selectOption("atelier");
    await page.getByLabel("Ville").selectOption("Thiès");
    await atelier.click();
    await expect(page).toHaveURL(/\/agenda\/\d+$/);
    await expect(page.getByRole("heading", { level: 1, name: "Atelier de langue des signes" })).toBeVisible();
    await expect(page.getByText("Initiation ouverte à tous.")).toBeVisible();

    // Les événements passés ne sont pas gardés : le site le dit au lieu d'afficher une liste vide
    await page.goto(reseau.url + "/agenda");
    await page.getByRole("button", { name: "Passés" }).click();
    await expect(page.getByText("Impossible de charger l'agenda.")).toBeVisible();

    await page.goto(reseau.url + "/articles");
    await page.getByRole("link", { name: /Comprendre la rééducation/ }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Comprendre la rééducation" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Les étapes" })).toBeVisible();

    // Un numéro absent de la copie mène à la page hors ligne, pas à une fiche vide
    await page.goto(reseau.url + "/articles/424242");
    await expect(page.getByRole("heading", { name: "Cette page demande une connexion" })).toBeVisible();
    expect(erreurs).toEqual([]);
  });

  test("un contenu non publié, vu par un administrateur, ne reste pas sur l'appareil", async ({ page, reseau }) => {
    const connexion = async (email: string) => {
      const r = await page.request.post(reseau.url + "/api/auth/login", { data: { email, mot_de_passe: PASSWORD } });
      expect(r.ok()).toBe(true);
      return r.json();
    };
    const ong = await connexion("ong@example.com");
    const cree = await page.request.post(reseau.url + "/api/articles/", {
      headers: { Authorization: `Bearer ${ong.access_token}` },
      data: {
        titre: "Brouillon confidentiel", resume: "Résumé du brouillon confidentiel.", categorie: "sante",
        contenu: "Brouillon confidentiel, à ne pas enregistrer sur l'appareil avant validation.",
      },
    });
    expect(cree.status()).toBe(201);
    const { id } = await cree.json();
    const admin = await connexion("admin@example.com");
    try {
      await page.goto(reseau.url + "/confidentialite");
      await page.evaluate((s) => {
        localStorage.setItem("token", s.access_token);
        localStorage.setItem("user", JSON.stringify(s.user));
      }, admin);
      await attendreSynchro(page);
      await page.goto(`${reseau.url}/articles/${id}`);
      await expect(page.getByRole("heading", { level: 1, name: "Brouillon confidentiel" })).toBeVisible();
      await page.waitForLoadState("networkidle");
      const entrees = await lireCaches(page);
      expect(entrees.some((e) => e.url === "/api/articles")).toBe(true);
      expect(entrees.filter((e) => /brouillon confidentiel/i.test(e.texte))).toEqual([]);
    } finally {
      await page.request.delete(`${reseau.url}/api/articles/${id}`, {
        headers: { Authorization: `Bearer ${admin.access_token}` },
      });
    }
  });

  test("un réseau qui ne répond plus laisse la place aux pages gardées", async ({ page, reseau }) => {
    await page.goto(reseau.url + "/");
    await attendreSynchro(page);
    reseau.figer();
    await page.goto(reseau.url + "/services");
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    await expect(page.getByText("Connexion difficile.")).toBeVisible({ timeout: 12000 });
  });

  test("une coupure de réseau ne déconnecte pas", async ({ page, reseau }) => {
    // Jeton expiré : le site tente de le renouveler, et le réseau tombe à ce moment-là
    await page.goto(reseau.url + "/");
    await page.evaluate(() => {
      localStorage.setItem("token", "expire");
      localStorage.setItem("refresh_token", "test");
      localStorage.setItem("user", JSON.stringify({ id: 1, nom: "T", prenom: "E", email: "t@example.com", role: "user" }));
    });
    await page.route("**/api/notifications/me", (r) => r.fulfill({ status: 401, json: {} }));
    await page.route("**/api/messages/unread-count", (r) => r.fulfill({ status: 401, json: {} }));
    let tentatives = 0;
    await page.route("**/api/auth/refresh", (r) => { tentatives++; return r.abort(); });
    await page.reload();
    await expect.poll(() => tentatives).toBeGreaterThan(0);
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => localStorage.getItem("refresh_token"))).toBe("test");
    await expect(page).not.toHaveURL(/connexion/);
  });

  test("rien de personnel n'est gardé sur l'appareil, et la déconnexion efface la session", async ({ page, reseau }) => {
    await page.goto(reseau.url + "/connexion");
    await page.locator('main input[type="email"]').fill(EMAIL);
    await page.locator('main input[type="password"]').fill(PASSWORD);
    await page.getByRole("button", { name: /se connecter|connexion/i }).first().click();
    await expect(page).not.toHaveURL(/\/connexion$/, { timeout: 15000 });
    for (const chemin of ["/messages", "/profil", "/dashboard", "/forum", "/temoignages", "/emploi"]) {
      await page.goto(reseau.url + chemin);
      await page.waitForLoadState("networkidle");
    }
    await attendreSynchro(page);

    const entrees = await lireCaches(page);
    const autorisees = [
      ...PAGES, "/hors-ligne", "/logo.png", "/__synchro",
      "/api/annuaire-services", "/api/ressources", "/api/jobs", "/api/stats/public",
      "/api/evenements", "/api/articles", "/agenda/987654321", "/articles/987654321",
    ];
    expect(entrees.map((e) => e.url).filter((u) => !u.startsWith("/_next/static/") && !autorisees.includes(u))).toEqual([]);
    expect(entrees.filter((e) => e.texte.includes(EMAIL))).toEqual([]);

    // Offres, événements et articles sont gardés sans le nom de la personne qui les a publiés
    for (const url of ["/api/jobs", "/api/evenements", "/api/articles"]) {
      const elements = JSON.parse(entrees.find((e) => e.url === url)!.texte);
      expect(elements.length, url).toBeGreaterThan(0);
      for (const { auteur } of elements) expect(auteur).toEqual({ id: expect.any(Number), nom: "", prenom: "" });
    }

    await reseau.couper();
    await page.goto(reseau.url + "/messages");
    await expect(page.getByRole("heading", { name: "Cette page demande une connexion" })).toBeVisible();
    await reseau.retablir();

    await page.goto(reseau.url + "/");
    await page.getByRole("button", { name: "Menu utilisateur" }).click();
    await page.getByRole("button", { name: /déconnexion|déconnecter/i }).first().click();
    await expect
      .poll(() => page.evaluate(() => ["token", "refresh_token", "user"].filter((c) => localStorage.getItem(c))))
      .toEqual([]);
  });
});
