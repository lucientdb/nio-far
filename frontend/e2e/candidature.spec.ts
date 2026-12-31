import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

// Comptes et offre créés par backend/seed_e2e.py
const PASSWORD = "Password123";
const PDF = Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF");

async function connexion(page: Page, email: string) {
  await page.goto("/connexion");
  await page.locator('main input[type="email"]').fill(email);
  await page.locator('main input[type="password"]').fill(PASSWORD);
  await page.getByRole("button", { name: /se connecter|connexion/i }).first().click();
  await expect(page).not.toHaveURL(/\/connexion$/, { timeout: 15000 });
}

test("recruteur vérifié par un admin, candidature avec CV, réponse, puis retrait", async ({ page, browser }) => {
  test.setTimeout(60000);
  const contexteAdmin = await browser.newContext();
  const admin = await contexteAdmin.newPage();
  await connexion(admin, "admin@example.com");
  const ouvrirVerifications = async () => {
    await admin.goto("/dashboard/admin");
    await admin.getByRole("button", { name: "Vérifications" }).click();
    await expect(admin.getByText("Chargement…")).toHaveCount(0);
  };
  const retirerVerif = admin.getByRole("button", { name: /retirer la vérification.*recruteur@example\.com/i });
  const verifier = admin.getByRole("button", { name: /^vérifier.*recruteur@example\.com/i });
  await ouvrirVerifications();
  if (await retirerVerif.count()) await retirerVerif.click();
  await expect(verifier).toBeVisible();

  await connexion(page, "alice@example.com");

  // Repart d'un état propre si un essai précédent a échoué en route
  await page.goto("/dashboard/candidatures");
  await expect(page.getByText("Chargement…")).toHaveCount(0);
  const restante = page.getByRole("button", { name: /retirer ma candidature/i });
  if (await restante.count()) {
    await restante.first().click();
    await page.getByRole("button", { name: "Oui, retirer" }).click();
    await expect(restante).toHaveCount(0);
  }

  await page.goto("/emploi");
  await page.getByRole("button", { name: "Assistant administratif E2E" }).click();
  const modal = page.getByRole("dialog");
  const boutonPostuler = modal.getByRole("button", { name: /postuler avec mon cv/i });
  await expect(modal.getByText(/n'a pas encore vérifié ce recruteur/i)).toBeVisible();
  await expect(boutonPostuler).toHaveCount(0);

  await verifier.click();
  await expect(retirerVerif).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Assistant administratif E2E" }).click();
  await boutonPostuler.click();

  // Mauvais format refusé avant l'envoi
  await modal.getByLabel(/votre cv/i).setInputFiles({ name: "photo.png", mimeType: "image/png", buffer: Buffer.from("x") });
  await expect(modal.getByRole("alert")).toContainText("Format non accepté");

  await modal.getByLabel(/votre cv/i).setInputFiles({ name: "cv.pdf", mimeType: "application/pdf", buffer: PDF });
  await modal.getByLabel(/message au recruteur/i).fill("Bonjour, je suis disponible.");
  await modal.getByRole("button", { name: /envoyer ma candidature/i }).click();
  await expect(modal.getByRole("alert")).toContainText("Cochez la case");
  await modal.getByRole("checkbox").check();
  await modal.getByRole("button", { name: /envoyer ma candidature/i }).click();
  await expect(modal.getByRole("heading", { name: "Candidature envoyée" })).toBeVisible();

  // Le recruteur, dans une autre session, ouvre le CV et répond
  const contexte = await browser.newContext();
  const rh = await contexte.newPage();
  await connexion(rh, "recruteur@example.com");
  await rh.goto("/dashboard/recruteur");
  const [download] = await Promise.all([
    rh.waitForEvent("download"),
    rh.getByRole("button", { name: /télécharger le cv de/i }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("CV_E2E_Test.pdf");
  expect(await readFile(await download.path())).toEqual(PDF);
  await expect(rh.getByText("Vue par le recruteur")).toBeVisible();
  await rh.getByRole("button", { name: /^retenir/i }).click();
  await expect(rh.getByText("Retenue", { exact: true })).toBeVisible();
  await contexte.close();

  // Le candidat voit la réponse, puis retire sa candidature
  await page.goto("/dashboard/candidatures");
  await expect(page.getByText("Retenue", { exact: true })).toBeVisible();
  await expect(page.getByText(/CV ouvert par le recruteur/)).toBeVisible();
  await page.getByRole("button", { name: /retirer ma candidature/i }).click();
  await page.getByRole("button", { name: "Oui, retirer" }).click();
  await expect(page.getByText("Votre CV a été effacé.", { exact: false })).toBeVisible();
});
