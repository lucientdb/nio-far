import { expect, type Page } from "@playwright/test";
import { test } from "./reseau";

const EMAIL = process.env.E2E_USER_EMAIL || "alice@example.com";
const PASSWORD = process.env.E2E_USER_PASSWORD || "Password123";

const PAGES = ["/", "/services", "/education", "/emploi", "/confidentialite", "/conditions"];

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
    ];
    expect(entrees.map((e) => e.url).filter((u) => !u.startsWith("/_next/static/") && !autorisees.includes(u))).toEqual([]);
    expect(entrees.filter((e) => e.texte.includes(EMAIL))).toEqual([]);

    // L'offre est gardée, sans le nom de la personne qui l'a publiée
    const offres = JSON.parse(entrees.find((e) => e.url === "/api/jobs")!.texte);
    expect(offres.length).toBeGreaterThan(0);
    for (const offre of offres) expect(offre.auteur).toEqual({ id: expect.any(Number), nom: "", prenom: "" });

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
