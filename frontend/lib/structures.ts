/**
 * Structures publiques, centres, associations et ONG utiles aux personnes
 * en situation de handicap au Sénégal (aide, information, orientation).
 *
 * Uniquement des informations publiques. Chaque fiche renvoie vers le site officiel
 * quand il existe (`officiel: true`), sinon vers une page publique fiable qui présente
 * la structure (article de presse, étude officielle, annuaire).
 * Pas de numéro de téléphone tant qu'il n'a pas été vérifié auprès de la structure.
 */

export type StructureCategorie = "public" | "centre" | "federation" | "ong";

export type Structure = {
  nom: string;
  sigle?: string;
  categorie: StructureCategorie;
  /** Une phrase courte : ce que la structure apporte. */
  description: string;
  ou: string;
  /** Phrase du lecteur d'écran, quand `ou` n'est pas un simple lieu. */
  ouParle?: string;
  lien: string;
  /** true = site officiel de la structure ; false = page publique qui la présente */
  officiel: boolean;
};

export const STRUCTURE_CATEGORIES: { value: StructureCategorie | "toutes"; label: string }[] = [
  { value: "toutes", label: "Toutes" },
  { value: "public", label: "Services publics" },
  { value: "centre", label: "Centres spécialisés" },
  { value: "federation", label: "Associations" },
  { value: "ong", label: "ONG" },
];

const ETUDE_ETAT =
  "https://informationsanitaire.sec.gouv.sn/dataset/fad935ae-f740-40f7-a9a8-6081702cf9de/resource/3d8d8fa8-76ea-4320-b4b1-2e8780732141/download/etude-sur-les-stratgies-de-prise-en-charge-des-personnes-handicapees-au-senegal.pdf";
const CARTE_EGALITE = "https://primature.sn/actions-et-realisations/sante-et-protection-sociale/cartes-degalite-des-chances";

export const STRUCTURES: Structure[] = [
  // ── Services publics ──
  {
    nom: "Carte d'égalité des chances",
    categorie: "public",
    description: "Soins gratuits ou réduits, appareillage et bourses sociales.",
    ou: "Demande au service départemental de l'action sociale.",
    ouParle: "La demande se fait au service départemental de l'action sociale.",
    lien: CARTE_EGALITE,
    officiel: true,
  },
  {
    nom: "Services départementaux de l'action sociale",
    categorie: "public",
    description: "Premier guichet de l'État : information, orientation et programmes sociaux.",
    ou: "Dans chaque département.",
    lien: CARTE_EGALITE,
    officiel: true,
  },
  {
    nom: "Centres de promotion et de réinsertion sociale",
    sigle: "CPRS",
    categorie: "public",
    description: "Accompagnement social de proximité et appui à la réinsertion.",
    ou: "Dans toutes les régions.",
    lien: ETUDE_ETAT,
    officiel: false,
  },
  {
    nom: "Couverture sanitaire universelle",
    sigle: "SEN-CSU",
    categorie: "public",
    description: "Inscription à une mutuelle de santé pour réduire le coût des soins.",
    ou: "Mutuelles de chaque commune et espaces Sénégal Services.",
    ouParle: "L'inscription se fait dans les mutuelles de chaque commune et dans les espaces Sénégal Services.",
    lien: "https://lesoleil.sn/actualites/societe-fait-divers/enrolement-a-la-csu-disponible-dans-les-espaces-senegal-services/",
    officiel: false,
  },
  // ── Centres spécialisés ──
  {
    nom: "Centre Talibou Dabo",
    categorie: "centre",
    description: "École et rééducation pour enfants avec un handicap moteur.",
    ou: "Grand Yoff, Dakar.",
    lien: "https://www.au-senegal.com/centre-talibou-dabo,3463.html?lang=fr",
    officiel: false,
  },
  {
    nom: "Centre national d'appareillage orthopédique",
    sigle: "CNAO",
    categorie: "centre",
    description: "Prothèses, orthèses et aides à la mobilité.",
    ou: "Fann, Dakar.",
    lien: "https://lesoleil.sn/actualites/sciences/une-structure-sanitaire-au-coeur-de-lappui-aux-personnes-handicapees/",
    officiel: false,
  },
  {
    nom: "Institut national d'éducation et de formation des jeunes aveugles",
    sigle: "INEFJA",
    categorie: "centre",
    description: "École en braille et formation pour jeunes aveugles ou malvoyants.",
    ou: "Thiès.",
    lien: "https://www.seneplus.com/node/106320",
    officiel: false,
  },
  {
    nom: "Centres de réadaptation fonctionnelle",
    categorie: "centre",
    description: "Kinésithérapie et rééducation après un accident ou une maladie.",
    ou: "Notamment Mbour, Tivaouane et Thiès.",
    lien: ETUDE_ETAT,
    officiel: false,
  },
  {
    nom: "Centre Aminata Mbaye",
    categorie: "centre",
    description: "Éducation spécialisée pour enfants avec une déficience intellectuelle.",
    ou: "Grand Yoff, Dakar.",
    lien: "https://lesoleil.sn/actualites/education/centre-aminata-mbaye-les-enfants-deficients-intellectuels-expriment-leur-genie/",
    officiel: false,
  },
  {
    nom: "Centre des sourds de Pikine",
    categorie: "centre",
    description: "Scolarité en langue des signes et formation des jeunes sourds.",
    ou: "Pikine, Saint-Louis.",
    lien: "https://www.ndarinfo.com/PIKINE-SAINT-LOUIS-les-impacts-positifs-du-Centre-des-Sourds-muets-sur-la-vie-de-centaines-de-jeunes-video_a25989.html",
    officiel: false,
  },
  // ── Associations ──
  {
    nom: "Fédération sénégalaise des associations de personnes handicapées",
    sigle: "FSAPH",
    categorie: "federation",
    description: "Regroupe les associations, défend les droits et oriente vers la bonne association.",
    ou: "Dakar et fédérations régionales.",
    ouParle: "L'association est présente à Dakar et dans ses fédérations régionales.",
    lien: "https://lesoleil.sn/actualites/societe-fait-divers/handicap-au-senegal-la-fsaph-liste-ses-doleances-pour-lautonomisation-et-linclusion/",
    officiel: false,
  },
  {
    nom: "Association nationale des handicapés moteurs du Sénégal",
    sigle: "ANHMS",
    categorie: "federation",
    description: "Formation, programmes pour les femmes et soutien aux étudiants.",
    ou: "Dakar et régions.",
    ouParle: "L'association est présente à Dakar et dans les régions.",
    lien: "https://informations.handicap.fr/a--2175.php",
    officiel: false,
  },
  {
    nom: "Union nationale des aveugles du Sénégal",
    sigle: "UNAS",
    categorie: "federation",
    description: "Entraide et défense des droits des personnes aveugles et malvoyantes.",
    ou: "Dakar.",
    lien: ETUDE_ETAT,
    officiel: false,
  },
  {
    nom: "Association nationale des sourds du Sénégal",
    sigle: "ANASSEN",
    categorie: "federation",
    description: "Langue des signes, accès à l'information et défense des droits.",
    ou: "Dakar.",
    lien: ETUDE_ETAT,
    officiel: false,
  },
  {
    nom: "Association nationale des albinos du Sénégal",
    sigle: "ANAS",
    categorie: "federation",
    description: "Sensibilisation et accès aux soins de la peau et des yeux.",
    ou: "Thiès.",
    lien: "https://www.seneweb.com/fr/news/Societe/albinisme-lanas-accueille-la-celebration-avec-linauguration-dune-usine-de-cremes-solaires-a-thies_n_494971.html",
    officiel: false,
  },
  {
    nom: "Association pour la protection des enfants déficients mentaux",
    sigle: "ASEDEME",
    categorie: "federation",
    description: "Accompagne les familles d'enfants avec une déficience intellectuelle.",
    ou: "Dakar.",
    lien: "https://www.au-senegal.com/ASEDEME-Association-senegalaise.html?lang=fr",
    officiel: false,
  },
  {
    nom: "Association des juristes sénégalaises (boutiques de droit)",
    sigle: "AJS",
    categorie: "federation",
    description: "Conseil juridique gratuit, surtout pour les femmes et les personnes vulnérables.",
    ou: "Dakar et régions, boutiques itinérantes.",
    ouParle: "L'association est présente à Dakar et dans les régions, avec des boutiques itinérantes.",
    lien: "https://lesoleil.sn/actualites/societe-fait-divers/boutiques-de-droit-au-senegal-quand-les-femmes-portent-la-voix-des-sans-voix/",
    officiel: false,
  },
  // ── ONG ──
  {
    nom: "Humanity & Inclusion (Handicap International)",
    sigle: "HI",
    categorie: "ong",
    description: "Projets d'éducation inclusive, d'emploi et de réadaptation.",
    ou: "Dakar et régions.",
    ouParle: "L'organisation est présente à Dakar et dans les régions.",
    lien: "https://www.hi.org/en/country/senegal",
    officiel: true,
  },
  {
    nom: "Sightsavers",
    categorie: "ong",
    description: "Soins des yeux et projets d'inclusion.",
    ou: "Bureau à Dakar.",
    ouParle: "L'organisation a un bureau à Dakar.",
    lien: "https://www.sightsavers.org/where-we-work/senegal/",
    officiel: true,
  },
];
