import net from "node:net";
import { test as base, type BrowserContext } from "@playwright/test";

/**
 * Coupure réseau réelle. `context.setOffline()` ne suffit pas : il ne bloque pas les requêtes
 * faites par le service worker. Le navigateur passe donc par un petit relais TCP local,
 * que le test ferme pour couper le réseau, ou fige pour simuler un réseau qui ne répond plus.
 */
export class Reseau {
  private etat: "ouvert" | "coupe" | "fige" = "ouvert";
  private sockets = new Set<net.Socket>();
  private serveur: net.Server;
  url = "";

  constructor(cible: URL, private context: BrowserContext) {
    this.serveur = net.createServer((client) => {
      this.sockets.add(client);
      client.on("error", () => client.destroy());
      client.on("close", () => this.sockets.delete(client));
      if (this.etat === "coupe") return void client.destroy();
      if (this.etat === "fige") return;
      const amont = net.connect(Number(cible.port || 80), cible.hostname);
      amont.on("error", () => client.destroy());
      client.on("close", () => amont.destroy());
      client.pipe(amont).pipe(client);
    });
  }

  async demarrer() {
    await new Promise<void>((ok) => this.serveur.listen(0, "127.0.0.1", ok));
    this.url = `http://127.0.0.1:${(this.serveur.address() as net.AddressInfo).port}`;
  }

  private changer(etat: Reseau["etat"]) {
    this.etat = etat;
    this.sockets.forEach((s) => s.destroy());
  }

  /** Plus de réseau du tout. */
  async couper() {
    this.changer("coupe");
    await this.context.setOffline(true); // pour navigator.onLine
  }

  /** L'appareil se croit connecté, mais rien ne répond. */
  figer() {
    this.changer("fige");
  }

  async retablir() {
    this.changer("ouvert");
    await this.context.setOffline(false);
  }

  arreter() {
    this.changer("coupe");
    this.serveur.close();
  }
}

export const test = base.extend<{ reseau: Reseau }>({
  reseau: async ({ context }, fournir) => {
    const reseau = new Reseau(new URL(process.env.E2E_BASE_URL || "http://127.0.0.1:3100"), context);
    await reseau.demarrer();
    await fournir(reseau);
    reseau.arreter();
  },
});
