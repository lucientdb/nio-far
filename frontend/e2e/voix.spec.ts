import { test, expect, type Page } from "@playwright/test";

/** Remplace la voix et le micro du navigateur par des doublures contrôlables. */
async function simulerVoix(page: Page, voixLocale = true) {
  await page.addInitScript((locale) => {
    const w = window as any;
    w.__dit = [];
    w.__auto = true;
    let courant: any = null;
    const synth = {
      getVoices: () => [{ lang: "fr-FR", name: "Test", localService: locale }],
      speak(u: any) { courant = u; w.__dit.push(u.text); if (w.__auto) setTimeout(() => { if (courant === u) u.onend?.(); }, 5); },
      cancel() { const u = courant; courant = null; if (u) setTimeout(() => u.onerror?.({ error: "canceled" }), 0); },
    };
    Object.defineProperty(window, "speechSynthesis", { value: synth, configurable: true });
    w.SpeechSynthesisUtterance = class { text: string; constructor(t: string) { this.text = t; } };
    const Rec = class {
      onresult: any; onend: any; onerror: any;
      start() { w.__rec = this; w.__ecoutes = (w.__ecoutes ?? 0) + 1; }
      abort() { this.onerror?.({ error: "aborted" }); this.onend?.(); }
    };
    w.SpeechRecognition = Rec;
    w.webkitSpeechRecognition = Rec;
    w.__dire = (t: string) => {
      const r = w.__rec;
      r.onresult({ results: [Object.assign([{ transcript: t }], { isFinal: true })] });
      r.onend();
    };
  }, voixLocale);
}

const dit = (page: Page) => page.evaluate(() => (window as any).__dit as string[]);
const parler = (page: Page, t: string) => page.evaluate((x) => (window as any).__dire(x), t);

async function ouvrirMicro(page: Page) {
  await page.getByRole("button", { name: "Assistant vocal", exact: true }).click();
  await page.getByRole("button", { name: "Activer le micro" }).click();
  await expect(page.getByText("Je vous écoute…")).toBeVisible();
}

async function ecrireCommande(page: Page, texte: string) {
  await page.getByLabel("Écrire une commande").fill(texte);
  await page.getByRole("button", { name: "Valider la commande" }).click();
}

test.describe("Lecteur d'écran", () => {
  test("lit la page, met en pause, reprend et s'arrête", async ({ page }) => {
    await simulerVoix(page);
    await page.goto("/conditions", { waitUntil: "networkidle" });
    await page.evaluate(() => { (window as any).__auto = false; });
    await page.keyboard.press("Alt+KeyL");
    await expect(page.getByRole("group", { name: "Lecture de la page" })).toBeVisible();
    await expect(page.locator("[data-lecture-en-cours]")).toHaveCount(1);
    await page.getByRole("button", { name: "Passage suivant" }).click();
    await page.getByRole("button", { name: "Mettre en pause" }).click();
    const avant = await dit(page);
    await page.getByRole("button", { name: "Reprendre la lecture" }).click();
    const apres = await dit(page);
    expect(apres.at(-1)).toBe(avant.at(-1));
    await page.keyboard.press("Escape");
    await expect(page.getByRole("group", { name: "Lecture de la page" })).toHaveCount(0);
    await expect(page.locator("[data-lecture-en-cours]")).toHaveCount(0);
  });

  test("lit toute la page jusqu'au bout, titre compris", async ({ page }) => {
    await simulerVoix(page);
    await page.goto("/conditions", { waitUntil: "networkidle" });
    const titre = (await page.locator("#main-content h1").innerText()).trim();
    await page.keyboard.press("Alt+KeyL");
    await expect.poll(async () => (await dit(page)).length).toBeGreaterThan(10);
    await expect(page.getByRole("group", { name: "Lecture de la page" })).toHaveCount(0);
    expect((await dit(page)).join(" ")).toContain(titre);
  });

  test("construit des phrases au lieu de lire les icônes et étiquettes une à une", async ({ page }) => {
    await simulerVoix(page);
    await page.goto("/services", { waitUntil: "networkidle" });
    await page.keyboard.press("Alt+KeyL");
    await expect(page.getByRole("group", { name: "Lecture de la page" })).toHaveCount(0, { timeout: 20000 });
    const tout = (await dit(page)).join(" ");
    expect(tout).toContain("Centre Talibou Dabo est un centre spécialisé.");
    expect(tout).toContain("Le centre est situé à Grand Yoff, à Dakar.");
    expect(tout).toContain("Filtrer les structures.");
  });

  test("lit le contenu des listes de résultats, pas seulement leur titre", async ({ page }) => {
    await simulerVoix(page);
    await page.goto("/agenda", { waitUntil: "networkidle" });
    await page.keyboard.press("Alt+KeyL");
    await expect(page.getByRole("group", { name: "Lecture de la page" })).toHaveCount(0, { timeout: 20000 });
    expect((await dit(page)).join(" ")).toMatch(/L'événement a lieu le \S+ \d+/);
  });

  test("annonce les champs sans jamais dire leur contenu", async ({ page }) => {
    await simulerVoix(page);
    await page.goto("/connexion", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Ouvrir les options d'accessibilité" }).click();
    await page.getByRole("switch", { name: "Activer le lecteur d'écran" }).click();
    await page.locator('main input[type="email"]').fill("secret@example.com");
    await page.locator('main input[type="password"]').fill("MotSecret9");
    await page.locator('main input[type="email"]').focus();
    await expect.poll(async () => (await dit(page)).join(" ")).toContain("champ mot de passe");
    const tout = (await dit(page)).join(" ");
    expect(tout).not.toContain("secret@example.com");
    expect(tout).not.toContain("MotSecret9");
  });

  test("ne confie pas une page personnelle à une voix en ligne", async ({ page }) => {
    await simulerVoix(page, false);
    await page.goto("/connexion", { waitUntil: "networkidle" });
    await expect(page.locator("#main-content h1")).toBeVisible();
    await page.keyboard.press("Alt+KeyL");
    await expect(page.getByText(/pas de voix française installée/)).toBeVisible();
    expect(await dit(page)).toEqual([]);
  });
});

test.describe("Assistant vocal", () => {
  test("le micro n'est permis que pour notre site", async ({ page }) => {
    const resp = await page.goto("/", { waitUntil: "networkidle" });
    expect(resp?.headers()["permissions-policy"]).toContain("microphone=(self)");
  });

  test("n'ouvre pas le micro sans accord, puis navigue à la voix", async ({ page }) => {
    await simulerVoix(page);
    await page.goto("/", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Assistant vocal", exact: true }).click();
    expect(await page.evaluate(() => (window as any).__ecoutes ?? 0)).toBe(0);
    await page.getByRole("button", { name: "Activer le micro" }).click();
    await parler(page, "ouvre les offres d'emploi");
    await expect(page).toHaveURL(/\/emploi$/);
    expect((await dit(page)).join(" ")).toContain("J'ouvre : Emploi");
  });

  test("remplit la recherche d'une autre page", async ({ page }) => {
    await simulerVoix(page);
    await page.goto("/", { waitUntil: "networkidle" });
    await ouvrirMicro(page);
    await parler(page, "cherche comptable dans les offres");
    await expect(page).toHaveURL(/\/emploi$/);
    await expect(page.locator("#main-content input").first()).toHaveValue("comptable");
  });

  test("cherche dans tout le site quand la page n'a pas de recherche", async ({ page }) => {
    await simulerVoix(page);
    await page.goto("/conditions", { waitUntil: "networkidle" });
    await ouvrirMicro(page);
    await parler(page, "cherche transport");
    await expect(page).toHaveURL(/\/recherche\?q=transport$/);
    await expect(page.getByRole("searchbox", { name: "Mots recherchés" })).toHaveValue("transport");
  });

  test("rouvre le micro après une commande en écoute continue", async ({ page }) => {
    await simulerVoix(page);
    await page.goto("/", { waitUntil: "networkidle" });
    await ouvrirMicro(page);
    await page.getByLabel(/Garder le micro ouvert/).check();
    await parler(page, "agrandis le texte");
    await expect(page.locator("html")).toHaveAttribute("data-fontsize", "large");
    await expect.poll(() => page.evaluate(() => (window as any).__ecoutes)).toBe(2);
  });

  test("dicte dans un champ, mais jamais dans un mot de passe", async ({ page }) => {
    await simulerVoix(page);
    await page.goto("/connexion", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Assistant vocal", exact: true }).click();
    await ecrireCommande(page, "clique sur email");
    await expect(page.locator('main input[type="email"]')).toBeFocused();
    await ecrireCommande(page, "écris awa@example.com");
    await expect(page.locator('main input[type="email"]')).toHaveValue("awa@example.com");
    await ecrireCommande(page, "clique sur mot de passe");
    await ecrireCommande(page, "écris bonjour");
    await expect(page.getByText(/Les mots de passe ne se dictent pas/)).toBeVisible();
    await expect(page.locator('main input[type="password"]')).toHaveValue("");
  });

  test("demande confirmation avant la déconnexion", async ({ page }) => {
    // Session factice : le vrai serveur la refuserait et déconnecterait tout seul.
    await page.route("**/api/**", (r) => r.abort());
    await simulerVoix(page);
    await page.goto("/", { waitUntil: "networkidle" });
    await page.evaluate(() => {
      localStorage.setItem("token", "x");
      localStorage.setItem("user", JSON.stringify({ id: 1, nom: "T", prenom: "E", email: "e@example.com", role: "user" }));
    });
    await page.getByRole("button", { name: "Assistant vocal", exact: true }).click();
    await ecrireCommande(page, "déconnecte-moi");
    expect(await page.evaluate(() => localStorage.getItem("token"))).toBe("x");
    await ecrireCommande(page, "oui");
    await expect.poll(() => page.evaluate(() => localStorage.getItem("token"))).toBeNull();
  });
});
