import { test, expect, type Page } from "@playwright/test";

const PASSWORD = process.env.E2E_USER_PASSWORD || "Password123";

async function seConnecter(page: Page, email: string) {
  await page.goto("/connexion");
  await page.locator('main input[type="email"]').fill(email);
  await page.locator('main input[type="password"]').fill(PASSWORD);
  await page.getByRole("button", { name: /se connecter|connexion/i }).first().click();
  await expect(page).not.toHaveURL(/\/connexion$/, { timeout: 15000 });
}

test("recherche sans accents, filtre par type et ouverture d'une offre", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Rechercher sur le site" }).first().click();
  await page.getByRole("searchbox", { name: "Mots recherchés" }).fill("reeducation");
  await page.getByRole("button", { name: "Rechercher", exact: true }).click();
  await expect(page).toHaveURL(/q=reeducation/);
  await expect(page.getByRole("link", { name: "Comprendre la rééducation" })).toBeVisible();

  await page.getByRole("checkbox", { name: /Offres d'emploi/ }).check();
  await expect(page.getByRole("link", { name: "Comprendre la rééducation" })).toHaveCount(0);
  await page.getByRole("link", { name: "Aide en rééducation" }).click();
  await expect(page.getByRole("dialog", { name: "Aide en rééducation" })).toBeVisible();

  await page.goBack();
  await expect(page.getByRole("checkbox", { name: /Offres d'emploi/ })).toBeChecked();
});

test("agenda : filtre, fiche et fichier calendrier", async ({ page }) => {
  await page.goto("/agenda");
  const lien = page.getByRole("link", { name: "Atelier de langue des signes" });
  await expect(lien).toBeVisible();
  await page.getByLabel("Aménagement").selectOption("braille");
  await expect(lien).toHaveCount(0);
  await page.getByLabel("Aménagement").selectOption("lsf");
  await lien.click();
  await expect(page.getByRole("heading", { level: 1, name: "Atelier de langue des signes" })).toBeVisible();
  const telechargement = page.waitForEvent("download");
  await page.getByRole("link", { name: "Ajouter à mon calendrier" }).click();
  expect((await telechargement).suggestedFilename()).toMatch(/\.ics$/);
});

test("une ONG propose un article, l'admin le publie, le public le lit", async ({ browser }) => {
  const titre = `Article proposé ${Date.now()}`;
  const ong = await (await browser.newContext()).newPage();
  await seConnecter(ong, "ong@example.com");
  await ong.goto("/dashboard/publications");
  await ong.getByRole("button", { name: /^Articles/ }).click();
  await ong.getByRole("button", { name: "Écrire un article" }).click();
  await ong.getByLabel("Titre").fill(titre);
  await ong.getByLabel("Résumé").fill("Un résumé assez long.");
  await ong.getByLabel("Texte de l'article").fill("## Intertitre\n\nUn texte de plus de cinquante caractères, <script>alert(1)</script> compris.");
  await ong.getByRole("button", { name: "Enregistrer" }).click();
  await expect(ong.getByText(/administrateur va le valider/)).toBeVisible();

  const visiteur = await (await browser.newContext()).newPage();
  await visiteur.goto("/articles");
  await expect(visiteur.getByRole("link", { name: "Comprendre la rééducation" })).toBeVisible();
  await expect(visiteur.getByRole("link", { name: titre })).toHaveCount(0);

  const admin = await (await browser.newContext()).newPage();
  await seConnecter(admin, "admin@example.com");
  await admin.goto("/dashboard/publications");
  await admin.getByRole("button", { name: /^Articles/ }).click();
  await admin.getByRole("button", { name: `Publier « ${titre} »` }).click();
  await expect(admin.getByText("C'est en ligne.")).toBeVisible();

  // Nouveau visiteur : le navigateur du premier peut garder l'ancienne liste quelques secondes
  const lecteur = await (await browser.newContext()).newPage();
  await lecteur.goto("/articles");
  await lecteur.getByRole("link", { name: titre }).click();
  await expect(lecteur.getByRole("heading", { level: 2, name: "Intertitre" })).toBeVisible();
  await expect(lecteur.getByText("<script>alert(1)</script>")).toBeVisible();
});
