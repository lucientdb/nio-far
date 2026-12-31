import { test, expect } from "@playwright/test";

const EMAIL = process.env.E2E_USER_EMAIL || "alice@example.com";
const PASSWORD = process.env.E2E_USER_PASSWORD || "Password123";

test.describe("Parcours public", () => {
  test("la page d'accueil se charge", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/Nio Far/i);
    // Le lien d'évitement clavier (accessibilité) est présent
    await expect(page.getByRole("link", { name: /contenu principal/i })).toHaveCount(1);
  });

  test("navigation vers la page de connexion", async ({ page }) => {
    await page.goto("/connexion");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator('main input[type="email"]')).toBeVisible();
    await expect(page.locator('main input[type="password"]')).toBeVisible();
  });

  test("la page d'inscription s'affiche (étape 1 : choix du profil)", async ({ page }) => {
    await page.goto("/inscription");
    await expect(page.getByRole("heading", { name: /créer mon compte/i })).toBeVisible();
    // Les trois types de profil sont proposés
    await expect(page.getByText(/personne/i).first()).toBeVisible();
    await expect(page.getByText(/expert/i).first()).toBeVisible();
  });

  test("un en-tête de sécurité est bien servi par le frontend", async ({ page }) => {
    const resp = await page.goto("/");
    expect(resp?.headers()["x-frame-options"]).toBe("DENY");
    expect(resp?.headers()["content-security-policy"]).toContain("default-src 'self'");
  });
});

test.describe("Parcours authentifié", () => {
  test("connexion d'un membre existant puis accès à l'espace", async ({ page }) => {
    await page.goto("/connexion");
    await page.locator('main input[type="email"]').fill(EMAIL);
    await page.locator('main input[type="password"]').fill(PASSWORD);
    await page.getByRole("button", { name: /se connecter|connexion/i }).first().click();
    // Après connexion, on quitte la page /connexion (redirection vers un dashboard)
    await expect(page).not.toHaveURL(/\/connexion$/, { timeout: 15000 });
  });

  test("une route protégée renvoie vers la connexion sans session", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/connexion/, { timeout: 15000 });
  });
});
