import { test, expect } from "@playwright/test";
import { enumerer, phraseHoraires, phraseIcone, phraseLieu, prononcer } from "../lib/voix/phrases";

// Phrases du lecteur d'écran : fonctions pures, sans navigateur.
const SERVICE = { nom: "Le service" };

const LIEUX: Array<[string | string[], string]> = [
  ["Grand Yoff, Dakar.", "Le service est situé à Grand Yoff, à Dakar."],
  ["Le Plateau", "Le service est situé au Plateau."],
  ["Les Almadies, Dakar", "Le service est situé aux Almadies, à Dakar."],
  [["Dakar", "Thiès", "Saint-Louis"], "Le service est situé à Dakar, à Thiès et à Saint-Louis."],
  ["Dans chaque département.", "Le service se trouve dans chaque département."],
  ["Avenue Bourguiba, Dakar", "L'adresse est : Avenue Bourguiba, Dakar."],
  ["Notamment Mbour et Thiès.", "Le service est situé notamment à Mbour et Thiès."],
  ["Sénégal", "Le service se trouve au Sénégal."],
  ["", ""],
];
for (const [lieu, attendu] of LIEUX) {
  test(`lieu : ${JSON.stringify(lieu)}`, () => expect(phraseLieu(SERVICE, lieu)).toBe(attendu));
}

test("accorde le sujet", () => {
  expect(phraseLieu({ nom: "L'association", feminin: true }, "Thiès")).toBe("L'association est située à Thiès.");
  expect(phraseLieu({ nom: "Ces centres", pluriel: true }, "Dans toutes les régions")).toBe("Ces centres se trouvent dans toutes les régions.");
});

const PRONONCES: Array<[string, string]> = [
  ["Lun–Ven · 8h–17h30", "du lundi au vendredi, de 8 heures à 17 heures 30"],
  ["31/12/2026 à 14:05", "31 décembre 2026 à 14 heures 5"],
  ["01/01/2027 17:19", "1er janvier 2027 à 17 heures 19"],
  ["Durée : 15 min. Publié le 1 mai 2027.", "Durée : 15 minutes. Publié le 1er mai 2027."],
  ["Il y a 3h", "Il y a 3 heures"],
  ["Il y a 1j", "Il y a 1 jour"],
  ["15 min de lecture", "15 minutes de lecture"],
  ["Droits & lois", "Droits et lois"],
  ["Marie Diop, dimanche", "Marie Diop, dimanche"],
  ["24h/24", "24 heures sur 24"],
];
for (const [ecrit, dit] of PRONONCES) {
  test(`prononciation : ${ecrit}`, () => expect(prononcer(ecrit)).toBe(dit));
}

test("horaires, listes et icônes deviennent des phrases", () => {
  expect(phraseHoraires(SERVICE, "Lun–Ven · 8h–17h")).toBe("Le service est ouvert du lundi au vendredi, de 8 heures à 17 heures.");
  expect(phraseHoraires(SERVICE, "Sur rendez-vous")).toBe("Horaires : Sur rendez-vous.");
  expect(enumerer(["a", "b", "c"])).toBe("a, b et c");
  expect(phraseIcone("map-pin", "Thiès")).toBe("Situé à Thiès.");
  expect(phraseIcone("phone", "+221 77 000 00 00")).toBe("Numéro de téléphone : +221 77 000 00 00.");
  expect(phraseIcone("eye", "0")).toBe("Aucune vue.");
  expect(phraseIcone("eye", "12")).toBe("12 vues.");
  expect(phraseIcone("message-square", "1")).toBe("1 commentaire.");
  expect(phraseIcone("users", "Rejoindre la communauté")).toBe("Rejoindre la communauté");
});
