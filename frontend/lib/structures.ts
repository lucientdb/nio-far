/**
 * Structures publiques, fédérations, associations et ONG utiles aux personnes
 * en situation de handicap au Sénégal (aide, information, orientation).
 *
 * Uniquement des informations publiques. Sources principales :
 * - « Étude sur les stratégies de prise en charge des personnes handicapées au Sénégal »
 *   (portail informationsanitaire.sec.gouv.sn)
 * - Presse sénégalaise (Le Soleil, NdarInfo) pour la Carte d'égalité des chances
 * - Sites officiels de Humanity & Inclusion et Sightsavers
 * - Le Soleil, NdarInfo, Au-Sénégal.com (Centre Aminata Mbaye, ASEDEME, centre des sourds
 *   de Pikine à Saint-Louis, boutiques de droit de l'AJS), SEN-CSU pour la couverture santé
 *
 * Pas de numéro de téléphone tant qu'il n'a pas été vérifié auprès de la structure.
 */

export type StructureCategorie = "public" | "centre" | "federation" | "ong";

export type Structure = {
  nom: string;
  sigle?: string;
  categorie: StructureCategorie;
  description: string;
  pourQuoi: string[];
  ou: string;
  site?: string;
};

export const STRUCTURE_CATEGORIES: { value: StructureCategorie | "toutes"; label: string }[] = [
  { value: "toutes", label: "Toutes" },
  { value: "public", label: "Services publics" },
  { value: "centre", label: "Centres spécialisés" },
  { value: "federation", label: "Fédérations & associations" },
  { value: "ong", label: "ONG" },
];

export const STRUCTURES: Structure[] = [
  // ── Services publics ──
  {
    nom: "Services départementaux de l'action sociale",
    categorie: "public",
    description:
      "Premier guichet de l'État pour les personnes handicapées : information, orientation et inscription aux programmes sociaux.",
    pourQuoi: [
      "Demander la Carte d'égalité des chances",
      "S'inscrire aux bourses de sécurité familiale",
      "Être orienté vers les aides techniques et les soins",
    ],
    ou: "Dans chaque département, souvent au Centre de promotion et de réinsertion sociale (CPRS) ou à la préfecture.",
  },
  {
    nom: "Carte d'égalité des chances",
    categorie: "public",
    description:
      "Carte délivrée par l'État aux personnes handicapées (ministère de la Famille et des Solidarités, Direction de l'action sociale).",
    pourQuoi: [
      "Gratuité totale ou partielle des soins dans les structures publiques",
      "Tarifs réduits dans certains services de santé privés",
      "Prise en charge d'appareillages et d'aides techniques",
      "Accès aux bourses sociales",
    ],
    ou: "Inscription auprès du service départemental de l'action sociale de votre département.",
  },
  {
    nom: "Centres de promotion et de réinsertion sociale",
    sigle: "CPRS",
    categorie: "public",
    description:
      "Réseau de centres de la Direction de l'action sociale présents dans toutes les régions : accueil, accompagnement social et réinsertion.",
    pourQuoi: [
      "Accompagnement social de proximité",
      "Appui à la réinsertion et aux microprojets",
      "Relais pour les démarches administratives",
    ],
    ou: "Plus de 40 centres répartis dans les régions (Dakar, Thiès, Saint-Louis, Kaolack, Ziguinchor, etc.).",
  },
  {
    nom: "Couverture sanitaire universelle (mutuelles de santé)",
    sigle: "SEN-CSU",
    categorie: "public",
    description:
      "Agence publique de la couverture sanitaire universelle (ex-Agence de la CMU) : adhésion aux mutuelles de santé communautaires, avec des programmes de gratuité pour les publics vulnérables.",
    pourQuoi: [
      "S'inscrire à une mutuelle de santé de sa commune",
      "Faire valoir les droits liés à la Carte d'égalité des chances",
      "Réduire le coût des consultations et des médicaments",
    ],
    ou: "Mutuelles de santé dans chaque commune, et services régionaux de l'agence.",
  },
  // ── Centres spécialisés ──
  {
    nom: "Centre Talibou Dabo",
    sigle: "CTD",
    categorie: "centre",
    description:
      "Institution publique d'éducation et de réadaptation pour enfants en situation de handicap physique.",
    pourQuoi: ["Scolarisation adaptée", "Rééducation et réadaptation des enfants"],
    ou: "Grand Yoff, près du CTO, Dakar.",
  },
  {
    nom: "Centre national d'appareillage orthopédique",
    sigle: "CNAO",
    categorie: "centre",
    description: "Centre public de fabrication et d'adaptation de prothèses et d'orthèses.",
    pourQuoi: ["Prothèses et orthèses", "Aides à la mobilité"],
    ou: "Fann, Dakar.",
  },
  {
    nom: "Institut national d'éducation et de formation des jeunes aveugles",
    sigle: "INEFJA",
    categorie: "centre",
    description: "Établissement public d'éducation et de formation pour les enfants et jeunes aveugles ou malvoyants.",
    pourQuoi: ["Scolarité en braille", "Formation professionnelle des jeunes déficients visuels"],
    ou: "Thiès.",
  },
  {
    nom: "Centres de réadaptation fonctionnelle",
    categorie: "centre",
    description: "Centres de rééducation pour les personnes ayant un handicap moteur.",
    pourQuoi: ["Kinésithérapie et rééducation", "Suivi après un accident ou une maladie"],
    ou: "Notamment à Mbour, Tivaouane et Thiès.",
  },
  {
    nom: "Centre Aminata Mbaye",
    categorie: "centre",
    description:
      "Centre d'éducation spécialisée pour les enfants ayant une déficience intellectuelle (trisomie, autisme, etc.), porté par l'ASEDEME.",
    pourQuoi: ["Scolarisation et éveil adaptés", "Ateliers d'apprentissage et d'expression", "Conseil aux parents"],
    ou: "Grand Yoff, Dakar.",
  },
  {
    nom: "Centre des sourds de Pikine (Saint-Louis)",
    categorie: "centre",
    description: "Centre qui accueille et forme des enfants et jeunes sourds ou malentendants dans la région de Saint-Louis.",
    pourQuoi: ["Scolarité en langue des signes", "Formation et insertion des jeunes sourds"],
    ou: "Quartier de Pikine, Saint-Louis.",
  },
  // ── Fédérations & associations ──
  {
    nom: "Fédération sénégalaise des associations de personnes handicapées",
    sigle: "FSAPH",
    categorie: "federation",
    description:
      "Organisation faîtière qui regroupe les associations de personnes handicapées du pays et porte leur plaidoyer auprès de l'État.",
    pourQuoi: [
      "Connaître ses droits (loi d'orientation sociale)",
      "Être mis en relation avec l'association adaptée à son handicap",
      "Rejoindre le mouvement associatif",
    ],
    ou: "Siège à Dakar, fédérations régionales (Ziguinchor, Saint-Louis, Kolda…).",
  },
  {
    nom: "Association nationale des handicapés moteurs du Sénégal",
    sigle: "ANHMS",
    categorie: "federation",
    description:
      "Association des personnes ayant un handicap moteur, de leurs familles et de leurs proches, créée en 1981.",
    pourQuoi: ["Formation professionnelle", "Programmes pour les femmes", "Soutien aux étudiants"],
    ou: "Dakar, avec des associations régionales (Saint-Louis, Ziguinchor, Thiès).",
  },
  {
    nom: "Union nationale des aveugles du Sénégal",
    sigle: "UNAS",
    categorie: "federation",
    description: "Association des personnes aveugles et malvoyantes, créée en 1971.",
    pourQuoi: ["Entraide et défense des droits", "Information sur l'accès à l'éducation et à l'emploi"],
    ou: "Dakar.",
  },
  {
    nom: "Association nationale des sourds du Sénégal",
    sigle: "ANASSEN",
    categorie: "federation",
    description: "Association des personnes sourdes et malentendantes, créée en 1990.",
    pourQuoi: ["Langue des signes", "Accès à l'information et défense des droits"],
    ou: "Dakar.",
  },
  {
    nom: "Association nationale des albinos du Sénégal",
    sigle: "ANAS",
    categorie: "federation",
    description: "Association de défense et d'accompagnement des personnes atteintes d'albinisme.",
    pourQuoi: ["Sensibilisation", "Orientation vers les soins (peau, vue)"],
    ou: "Thiès.",
  },
  {
    nom: "Association sénégalaise pour la protection des enfants déficients mentaux",
    sigle: "ASEDEME",
    categorie: "federation",
    description:
      "Association de parents et de professionnels qui accompagne les enfants ayant une déficience intellectuelle et leurs familles.",
    pourQuoi: ["Orientation des familles", "Accès au Centre Aminata Mbaye", "Défense des droits des enfants"],
    ou: "Dakar.",
  },
  {
    nom: "Association des juristes sénégalaises (boutiques de droit)",
    sigle: "AJS",
    categorie: "federation",
    description:
      "Association de juristes qui tient des « boutiques de droit » : consultations juridiques gratuites, surtout pour les femmes et les personnes vulnérables.",
    pourQuoi: [
      "Conseil juridique gratuit (famille, héritage, violences, foncier)",
      "Aide pour faire valoir ses droits",
      "Orientation vers la justice",
    ],
    ou: "Boutiques de droit à Dakar et en régions (Kédougou, Mbour…), et boutiques itinérantes.",
  },
  // ── ONG ──
  {
    nom: "Humanity & Inclusion (Handicap International)",
    sigle: "HI",
    categorie: "ong",
    description:
      "ONG internationale qui mène au Sénégal des projets d'éducation inclusive, d'insertion professionnelle et d'accès à la santé.",
    pourQuoi: ["Éducation inclusive", "Accès à l'emploi", "Réadaptation"],
    ou: "Présente au Sénégal, avec des projets à Dakar et en régions.",
    site: "https://www.hi.org",
  },
  {
    nom: "Sightsavers",
    categorie: "ong",
    description:
      "ONG internationale spécialisée dans la santé visuelle et l'inclusion des personnes handicapées (éducation, emploi, participation politique).",
    pourQuoi: ["Soins des yeux, chirurgie de la cataracte", "Projets d'inclusion"],
    ou: "Bureau à Dakar.",
    site: "https://www.sightsavers.org/where-we-work/senegal/",
  },
];
