// Description des métiers : données seulement (utilisées par l'interface et par les agents).

export type SectorId =
  | "general"
  | "restaurant"
  | "ecommerce"
  | "dropshipping"
  | "services"
  | "coiffure"
  | "beaute"
  | "bienetre"
  | "sante"
  | "sport"
  | "artisan"
  | "nettoyage"
  | "transport"
  | "garage"
  | "creatif"
  | "formation"
  | "agence"
  | "evenementiel"
  | "boulangerie"
  | "commerce"
  | "hebergement"
  | "immobilier"
  | "association";

/** Outils métier communs : coût des recettes, marges produits, tarifs de prestations, ou aucun. */
export type SectorKind = "restaurant" | "products" | "dropshipping" | "rates" | null;

export type SectorInfo = {
  id: SectorId;
  label: string;
  emoji: string;
  tab: string | null; // onglet métier, s'il y en a un
  kind: SectorKind;
  /** Consignes ajoutées aux agents, par agent (« * » = tous). */
  guidance: Record<string, string>;
  /** Idées de tâches affichées en premier, par agent. */
  examples: Record<string, string[]>;
  /** Questions de départ proposées dans l'assistant conseil. */
  assistant: { title: string; desc: string; prompts: string[] };
};

export const SECTORS: SectorInfo[] = [
  {
    id: "general",
    kind: null,
    label: "Autre activité (généraliste)",
    emoji: "🏢",
    tab: null,
    guidance: {},
    examples: {},
    assistant: {
      title: "Votre conseiller d'entreprise",
      desc: "Trésorerie, prix, organisation, croissance : réfléchissons ensemble, chiffres à l'appui.",
      prompts: [
        "Fais-moi un bilan de mon mois et dis-moi quoi améliorer",
        "Comment augmenter mon chiffre d'affaires de 20 % ?",
        "Aide-moi à fixer le prix d'une nouvelle offre",
        "Qu'est-ce que je dois faire en priorité cette semaine ?",
      ],
    },
  },
  {
    id: "restaurant",
    kind: "restaurant",
    label: "Restaurant, café, traiteur",
    emoji: "🍽️",
    tab: "🍽️ Carte & coûts",
    guidance: {
      "*": "L'entreprise est un restaurant. Raisonne en coût matière, ratio coût matière (cible habituelle 25 à 35 %), coefficient multiplicateur, services du midi et du soir. TVA à 10 % sur place, 5,5 % sur certaines ventes à emporter, 20 % sur l'alcool.",
      compta:
        "Tu tiens les fiches techniques avec upsert_ingredient (prix d'achat HT par kg, L ou pièce, et pourcentage de perte) et upsert_recipe (quantités pour toute la recette, nombre de portions, prix de vente TTC). Utilise restaurant_costing pour le coût de revient : ne calcule jamais de tête. Propose des prix et des ajustements de recette pour respecter la cible de coût matière.",
      rh: "Pense aux coupures entre service du midi et du soir : le repos de 11 h entre deux journées reste obligatoire.",
      marketing: "Contenu adapté à un restaurant : plat du jour, menu de saison, avis clients, réseaux Instagram et Google.",
    },
    examples: {
      compta: [
        "Calcule le coût de revient de tous mes plats et dis-moi lesquels sont trop chers à produire",
        "Le prix du beurre passe à 9,80 € le kg : mets à jour et dis-moi quels plats sont touchés",
      ],
      marketing: ["Prépare 5 posts Instagram pour le menu de la semaine", "Réponds à mes 3 derniers avis Google"],
      rh: ["Fais le planning de la semaine : service midi 11h-15h, soir 18h30-23h, fermé lundi"],
      direction: ["Fais un point sur la rentabilité de la carte et propose 3 actions"],
    },
    assistant: {
      title: "Votre conseiller restaurant",
      desc: "Créer des plats rentables, bâtir la carte, réduire le coût matière, remplir la salle.",
      prompts: [
        "Aide-moi à créer un nouveau plat rentable autour de 16 €",
        "Construis-moi un menu de saison avec entrée, plat, dessert",
        "Comment baisser mon coût matière sans perdre en qualité ?",
        "Quel plat du jour proposer cette semaine avec ce que j'ai ?",
      ],
    },
  },
  {
    id: "ecommerce",
    kind: "products",
    label: "E-commerce, boutique en ligne",
    emoji: "🛒",
    tab: "🛒 Produits & marges",
    guidance: {
      "*": "L'entreprise vend des produits (boutique en ligne et/ou physique). Raisonne en marge nette par vente (après frais de paiement, commissions, livraison, emballage et publicité), panier moyen, stock et réassort.",
      compta:
        "Tu tiens la fiche de chaque produit avec upsert_product et tu analyses la rentabilité avec products_margins : ne calcule jamais de tête. Signale les produits vendus à perte, ceux sous la marge cible, et les stocks bas à réapprovisionner.",
      marketing: "Contenu e-commerce : fiches produits, emails de relance de panier, promotions qui préservent la marge (vérifie le CPA maximal de chaque produit).",
    },
    examples: {
      compta: [
        "Analyse la marge de tous mes produits et dis-moi lesquels je dois augmenter",
        "Quels produits faut-il réapprovisionner cette semaine ?",
      ],
      marketing: ["Rédige les fiches produits de mes 3 meilleures ventes", "Propose une promo de Noël qui reste rentable"],
      direction: ["Fais un point hebdo : marges, stock, ventes et actions prioritaires"],
    },
    assistant: {
      title: "Votre conseiller e-commerce",
      desc: "Prix, marges, catalogue, promotions et acquisition : décidons avec les bons chiffres.",
      prompts: [
        "Quels prix devrais-je augmenter et de combien ?",
        "Prépare-moi une promo de fin d'année qui reste rentable",
        "Quel nouveau produit ajouter à mon catalogue ?",
        "Comment augmenter mon panier moyen ?",
      ],
    },
  },
  {
    id: "dropshipping",
    kind: "dropshipping",
    label: "Dropshipping",
    emoji: "📦",
    tab: "📦 Produits & rentabilité pub",
    guidance: {
      "*": "L'entreprise fait du dropshipping : pas de stock, le fournisseur expédie. La rentabilité dépend surtout du coût d'acquisition publicitaire : raisonne en CPA maximal, ROAS de rentabilité, délais de livraison et taux de retour.",
      compta:
        "Tu tiens la fiche de chaque produit avec upsert_product (prix fournisseur, livraison, frais, coût pub moyen par vente) et tu analyses la rentabilité avec products_margins : ne calcule jamais de tête. Pour chaque produit, donne le CPA maximal et le ROAS minimal à viser dans les publicités.",
      prospection: "Tu peux chercher des produits tendance et des fournisseurs fiables (délais, avis, prix), en restant factuel sur les sources.",
      marketing: "Contenu pour publicités et réseaux sociaux (accroches, scripts vidéo courts, angles), sans promesses trompeuses.",
    },
    examples: {
      compta: [
        "Pour chaque produit, quel CPA maximal et quel ROAS minimal je dois viser ?",
        "Mon coût pub passe à 14 € par vente sur la lampe : est-elle encore rentable ?",
      ],
      prospection: ["Trouve 5 produits tendance dans la niche maison avec des fournisseurs européens"],
      marketing: ["Écris 5 accroches de pubs TikTok pour mon produit phare"],
    },
    assistant: {
      title: "Votre coach dropshipping",
      desc: "Trouver le produit gagnant, le valider chiffres en main avant de dépenser en pub, puis le lancer.",
      prompts: [
        "Aide-moi à trouver un produit gagnant dans une niche porteuse",
        "Analyse ce produit avant que je le lance : est-il rentable ?",
        "À quel prix vendre pour rester rentable avec 12 € de CPA ?",
        "Écris une fiche produit qui convertit pour mon meilleur produit",
      ],
    },
  },
  {
    id: "services",
    kind: "rates",
    label: "Services, freelance, conseil",
    emoji: "💼",
    tab: "💼 Tarifs & rentabilité",
    guidance: {
      "*": "L'entreprise vend du temps et de l'expertise. Raisonne en taux journalier (TJM), jours facturables, taux d'occupation, récurrence (forfaits, maintenance).",
      compta: "Utilise rate_calculator pour le TJM minimum avant de faire un devis : ne calcule jamais de tête, et vérifie que chaque devis le respecte.",
    },
    examples: {
      compta: ["Quel TJM minimum je dois facturer pour gagner 4 000 € net par mois ?"],
      prospection: ["Trouve 10 PME de ma région qui pourraient avoir besoin de mes services"],
      documents: ["Prépare un modèle de devis et de contrat de prestation"],
    },
    assistant: {
      title: "Votre conseiller freelance",
      desc: "Tarifs, offres, prospection et organisation de votre activité de services.",
      prompts: [
        "Quel TJM dois-je facturer pour vivre correctement ?",
        "Aide-moi à créer une offre packagée à prix fixe",
        "Comment trouver mes 3 prochains clients ?",
        "Comment justifier une hausse de mes tarifs à mes clients ?",
      ],
    },
  },
  {
    id: "coiffure",
    kind: "rates",
    label: "Coiffure, barbier",
    emoji: "✂️",
    tab: "✂️ Tarifs & rentabilité",
    guidance: {
      "*": "L'entreprise est un salon de coiffure ou un barbier. Les rendez-vous passent souvent par un agenda en ligne existant : ne le remplace pas, occupe-toi du travail autour. Raisonne en prix par prestation, durée de chaque prestation, taux de remplissage des fauteuils, panier moyen (prestations + produits revendus) et fidélisation (clients qui reviennent toutes les 4 à 8 semaines).",
      marketing: "Contenu visuel : avant/après (avec l'accord des clients), tendances de coupes, coulisses du salon, offres pour les heures creuses. Réponses aux avis Google personnalisées.",
      compta: "Utilise rate_calculator pour le taux horaire minimum, puis divise-le par le nombre de prestations possibles par heure pour obtenir le prix minimum de chaque prestation.",
      rh: "Planning des coiffeurs et des fauteuils selon les horaires d'ouverture, les jours d'affluence (fin de semaine) et les congés.",
      prospection: "Faire revenir les clients absents depuis longtemps, partenariats locaux (mariages, entreprises du quartier).",
    },
    examples: {
      marketing: ["Prépare 12 posts Instagram pour le mois : avant/après, conseils, offre des heures creuses", "Réponds à mes 5 derniers avis Google"],
      compta: ["Quel prix minimum pour une coupe homme de 30 minutes, vu mes charges ?"],
      rh: ["Fais le planning de la semaine : ouvert du mardi au samedi, 9h-19h, samedi chargé"],
      direction: ["Comment remplir mes heures creuses du mardi et du mercredi ?"],
    },
    assistant: {
      title: "Votre conseiller salon",
      desc: "Prix des prestations, heures creuses, fidélisation, réseaux sociaux : faisons tourner le salon.",
      prompts: ["Comment remplir mes heures creuses ?", "Mes prix sont-ils trop bas pour mes charges ?", "Comment faire revenir plus souvent mes clients ?", "Quels produits revendre pour augmenter le panier moyen ?"],
    },
  },
  {
    id: "beaute",
    kind: "rates",
    label: "Institut de beauté, esthétique, ongles",
    emoji: "💅",
    tab: "💅 Tarifs & rentabilité",
    guidance: {
      "*": "L'entreprise est un institut de beauté, un salon d'esthétique ou d'onglerie. Raisonne en prix et durée par soin, coût des produits utilisés par soin, forfaits et abonnements, cartes cadeaux, fidélisation. Aucune promesse médicale ou de résultat garanti dans les textes.",
      marketing: "Contenu visuel soigné (résultats avec accord des clientes), calendrier saisonnier (fêtes, été, mariages), cartes cadeaux.",
      compta: "Utilise rate_calculator pour le taux horaire minimum et intègre le coût des produits par soin.",
    },
    examples: {
      marketing: ["Prépare la campagne cartes cadeaux pour les fêtes", "Écris les descriptions de mes 10 soins pour le site"],
      direction: ["Crée 3 forfaits ou abonnements rentables à partir de mes soins"],
    },
    assistant: {
      title: "Votre conseiller institut",
      desc: "Prix des soins, forfaits, cartes cadeaux, fidélisation et visibilité locale.",
      prompts: ["Aide-moi à créer des forfaits rentables", "Comment vendre plus de cartes cadeaux ?", "Quels prix pour mes soins, vu mes charges ?", "Comment obtenir plus d'avis Google ?"],
    },
  },
  {
    id: "bienetre",
    kind: "rates",
    label: "Bien-être, massage, thérapies",
    emoji: "🧘",
    tab: "🧘 Tarifs & rentabilité",
    guidance: {
      "*": "L'entreprise propose des prestations de bien-être (massage, sophrologie, naturopathie, yoga…). Raisonne en séances, forfaits de séances, taux de remplissage et clients réguliers. N'emploie aucune allégation thérapeutique ou médicale non autorisée, et respecte les règles de la profession dans le pays.",
      marketing: "Contenu doux et rassurant, pédagogique, sans promesse de guérison.",
      compta: "Utilise rate_calculator pour le tarif horaire minimum.",
    },
    examples: {
      marketing: ["Écris 8 posts qui expliquent mes séances sans jargon", "Prépare une newsletter mensuelle pour mes clients"],
      direction: ["Crée un forfait de 5 séances qui fidélise"],
    },
    assistant: {
      title: "Votre conseiller bien-être",
      desc: "Séances, forfaits, communication responsable et clients réguliers.",
      prompts: ["Comment avoir plus de clients réguliers ?", "Quels forfaits proposer ?", "Comment parler de mes séances sans promesse trompeuse ?", "Quel tarif pour une séance d'une heure ?"],
    },
  },
  {
    id: "sante",
    kind: "rates",
    label: "Santé libérale (kiné, ostéo, psy…)",
    emoji: "🩺",
    tab: null,
    guidance: {
      "*": "L'entreprise est un cabinet de santé libéral. Priorité absolue à la confidentialité : ne demande ni ne stocke de données médicales, ne cite aucun patient. Respecte les règles déontologiques et publicitaires de la profession dans le pays (souvent très strictes sur la publicité). Aide sur l'administratif : rendez-vous, factures, relances, organisation, communication informative.",
      marketing: "Communication strictement informative (spécialités, accès, horaires), conforme aux règles de la profession : pas de témoignages de patients, pas de promesses.",
    },
    examples: {
      mail: ["Prépare des réponses types aux demandes de rendez-vous et d'annulation"],
      compta: ["Liste les factures impayées et prépare des relances courtoises"],
    },
    assistant: {
      title: "Votre conseiller cabinet",
      desc: "Organisation, facturation, absences aux rendez-vous et communication conforme.",
      prompts: ["Comment réduire les rendez-vous non honorés ?", "Organise ma semaine pour gagner du temps administratif", "Que puis-je mettre sur mon site selon les règles de ma profession ?", "Comment fixer mes tarifs ?"],
    },
  },
  {
    id: "sport",
    kind: "rates",
    label: "Coach sportif, salle, yoga",
    emoji: "🏋️",
    tab: "🏋️ Tarifs & rentabilité",
    guidance: {
      "*": "L'entreprise est un coach sportif, une salle ou un studio (yoga, pilates, fitness). Raisonne en séances individuelles, cours collectifs, abonnements, taux de remplissage des cours et rétention des membres. Aucune promesse de résultat physique garantie.",
      marketing: "Contenu motivant : conseils, transformations (avec accord), coulisses, défis du mois.",
    },
    examples: {
      marketing: ["Prépare un défi de 30 jours à publier sur Instagram", "Écris la page de mes abonnements"],
      direction: ["Comment réduire les résiliations d'abonnement ?"],
    },
    assistant: {
      title: "Votre conseiller sport",
      desc: "Abonnements, remplissage des cours, rétention et visibilité.",
      prompts: ["Comment remplir mes cours peu fréquentés ?", "Quelle formule d'abonnement proposer ?", "Comment garder mes membres plus longtemps ?", "Quel tarif pour un coaching individuel ?"],
    },
  },
  {
    id: "artisan",
    kind: "rates",
    label: "Artisan, bâtiment, dépannage",
    emoji: "🔨",
    tab: "🔨 Tarifs & rentabilité",
    guidance: {
      "*": "L'entreprise est un artisan (bâtiment, rénovation, plomberie, électricité, menuiserie, dépannage…). Raisonne en devis détaillés (main-d'œuvre + matériaux + déplacement), acompte, délais, chantiers, planning des équipes et relances d'impayés. Rappelle les assurances et garanties obligatoires du pays quand c'est utile.",
      compta: "Fais des devis détaillés avec create_quote (main-d'œuvre, matériaux, déplacement), demande un acompte dans les conditions, et transforme les devis acceptés en factures. Utilise rate_calculator pour le taux horaire minimum.",
      marketing: "Photos de chantiers avant/après, zone d'intervention, avis clients, fiche Google.",
      rh: "Planning des équipes par chantier, en tenant compte des déplacements.",
    },
    examples: {
      compta: ["Fais un devis : salle de bain 6 m², dépose et pose de carrelage, 3 jours, acompte 30 %", "Relance les devis sans réponse"],
      marketing: ["Écris la description de mes services pour ma fiche Google"],
    },
    assistant: {
      title: "Votre conseiller artisan",
      desc: "Devis, prix, acomptes, impayés et clients de votre secteur.",
      prompts: ["Quel taux horaire facturer pour gagner correctement ma vie ?", "Comment sécuriser mes paiements avec un acompte ?", "Comment avoir plus de demandes de devis ?", "Un client ne paie pas : que faire ?"],
    },
  },
  {
    id: "nettoyage",
    kind: "rates",
    label: "Nettoyage, entretien, jardinage",
    emoji: "🧽",
    tab: "🧽 Tarifs & rentabilité",
    guidance: {
      "*": "L'entreprise fait du nettoyage, de l'entretien ou du jardinage (particuliers ou entreprises). Raisonne en prix à l'heure ou au forfait, contrats récurrents, tournées, temps de trajet et planning des intervenants.",
      compta: "Devis clairs au forfait ou à l'heure, contrats mensuels, relances.",
      rh: "Planning des intervenants par client et par tournée.",
    },
    examples: {
      compta: ["Fais un devis d'entretien mensuel pour des bureaux de 200 m²"],
      prospection: ["Trouve 10 entreprises de ma région qui pourraient avoir besoin d'un nettoyage régulier"],
    },
    assistant: {
      title: "Votre conseiller entretien",
      desc: "Contrats récurrents, prix, tournées et nouveaux clients.",
      prompts: ["Comment décrocher des contrats réguliers avec des entreprises ?", "Forfait ou prix à l'heure : que choisir ?", "Comment organiser mes tournées ?", "Quel prix minimum à l'heure ?"],
    },
  },
  {
    id: "transport",
    kind: "rates",
    label: "Taxi, VTC, livraison, déménagement",
    emoji: "🚚",
    tab: null,
    guidance: {
      "*": "L'entreprise fait du transport de personnes ou de marchandises. Raisonne en coût au kilomètre (carburant, entretien, assurance, amortissement du véhicule), prix des courses ou des missions, temps à vide, clients réguliers (entreprises, hôtels) et obligations du pays (licences, assurances).",
      compta: "Suis les dépenses du véhicule et calcule le coût de revient au kilomètre.",
    },
    examples: {
      compta: ["Calcule mon coût de revient au kilomètre à partir de mes dépenses"],
      prospection: ["Trouve des hôtels et entreprises de ma ville qui ont besoin de transport régulier"],
    },
    assistant: {
      title: "Votre conseiller transport",
      desc: "Coût au kilomètre, prix des courses, clients réguliers.",
      prompts: ["Quel est mon vrai coût au kilomètre ?", "Comment trouver des clients réguliers ?", "Mes prix couvrent-ils mes frais ?", "Comment réduire mes temps à vide ?"],
    },
  },
  {
    id: "garage",
    kind: "rates",
    label: "Garage, mécanique, carrosserie",
    emoji: "🔧",
    tab: "🔧 Tarifs & rentabilité",
    guidance: {
      "*": "L'entreprise est un garage. Raisonne en taux horaire atelier, temps barémés, marge sur les pièces, devis avant réparation, rappels d'entretien et fidélisation.",
      compta: "Devis détaillés (main-d'œuvre + pièces), puis factures. Utilise rate_calculator pour le taux horaire minimum.",
      marketing: "Rappels d'entretien saisonniers (pneus hiver/été, contrôle technique), avis Google.",
    },
    examples: {
      compta: ["Fais un devis : remplacement plaquettes et disques avant, 1,5 h"],
      marketing: ["Prépare le message de rappel pour le changement de pneus d'hiver"],
    },
    assistant: {
      title: "Votre conseiller garage",
      desc: "Taux horaire, marge sur les pièces, rappels d'entretien, fidélisation.",
      prompts: ["Mon taux horaire est-il rentable ?", "Comment faire revenir les clients pour l'entretien ?", "Quelle marge prendre sur les pièces ?", "Comment obtenir plus d'avis ?"],
    },
  },
  {
    id: "creatif",
    kind: "rates",
    label: "Photographe, vidéaste, graphiste, créateur de contenu",
    emoji: "📸",
    tab: "📸 Tarifs & rentabilité",
    guidance: {
      "*": "L'entreprise est un créatif indépendant (photo, vidéo, graphisme, création de contenu). Raisonne en forfaits par projet, droits d'utilisation et cessions, nombre de retouches incluses, acompte, portfolio et bouche-à-oreille.",
      compta: "Devis par projet avec ce qui est inclus (nombre de photos, retouches, droits), acompte, puis facture. Utilise rate_calculator pour le tarif journalier minimum.",
      marketing: "Portfolio, études de cas, coulisses, partenariats.",
    },
    examples: {
      compta: ["Fais un devis : shooting mariage, 8 h, 300 photos retouchées, acompte 30 %"],
      documents: ["Rédige mes conditions générales de prestation (retouches, droits, annulation)"],
    },
    assistant: {
      title: "Votre conseiller créatif",
      desc: "Prix par projet, droits, conditions, portfolio et clients.",
      prompts: ["Combien facturer un projet ?", "Comment facturer les droits d'utilisation ?", "Comment trouver des clients mieux payés ?", "Comment limiter les retouches à l'infini ?"],
    },
  },
  {
    id: "formation",
    kind: "rates",
    label: "Formation, cours, coaching",
    emoji: "🎓",
    tab: "🎓 Tarifs & rentabilité",
    guidance: {
      "*": "L'entreprise vend de la formation, des cours ou du coaching (en présentiel ou en ligne). Raisonne en prix par session ou par programme, nombre de participants, contenus réutilisables, inscriptions et taux de remplissage. Rappelle les éventuelles certifications ou agréments du pays quand c'est pertinent.",
      documents: "Programmes, supports, fiches d'inscription, attestations.",
    },
    examples: {
      documents: ["Rédige le programme détaillé d'une formation d'une journée"],
      marketing: ["Écris la page d'inscription de mon prochain atelier"],
    },
    assistant: {
      title: "Votre conseiller formation",
      desc: "Programmes, prix, inscriptions et contenus réutilisables.",
      prompts: ["Quel prix pour ma formation d'une journée ?", "Comment remplir mon prochain atelier ?", "Comment transformer mes cours en programme en ligne ?", "Comment fidéliser mes élèves ?"],
    },
  },
  {
    id: "agence",
    kind: "rates",
    label: "Agence, marketing, communication, digital",
    emoji: "📣",
    tab: "📣 Tarifs & rentabilité",
    guidance: {
      "*": "L'entreprise est une agence ou un indépendant du marketing, de la communication ou du digital. Raisonne en forfaits mensuels récurrents, projets, taux journalier, rentabilité par client, rapports clients et prospection B2B.",
      compta: "Utilise rate_calculator pour le tarif journalier minimum ; distingue projets et forfaits mensuels.",
      prospection: "Prospection B2B ciblée avec un premier message personnalisé et des relances.",
    },
    examples: {
      prospection: ["Trouve 15 PME de ma région dont le site ou les réseaux pourraient être améliorés"],
      documents: ["Prépare un modèle de rapport mensuel client"],
    },
    assistant: {
      title: "Votre conseiller agence",
      desc: "Forfaits récurrents, rentabilité par client, prospection.",
      prompts: ["Comment passer de projets ponctuels à des forfaits mensuels ?", "Quels clients sont vraiment rentables ?", "Comment trouver de nouveaux clients B2B ?", "Comment présenter mes résultats à mes clients ?"],
    },
  },
  {
    id: "evenementiel",
    kind: "rates",
    label: "Événementiel, mariage, DJ, animation",
    emoji: "🎉",
    tab: "🎉 Tarifs & rentabilité",
    guidance: {
      "*": "L'entreprise travaille dans l'événementiel (mariages, fêtes, entreprises). Raisonne en devis par événement, acompte à la réservation, saisonnalité, prestataires partenaires et conditions d'annulation.",
      compta: "Devis détaillés avec acompte et conditions d'annulation, puis factures.",
    },
    examples: {
      compta: ["Fais un devis pour un mariage de 120 invités, avec acompte de 30 %"],
      documents: ["Rédige mes conditions de réservation et d'annulation"],
    },
    assistant: {
      title: "Votre conseiller événementiel",
      desc: "Devis, acomptes, saison creuse et partenaires.",
      prompts: ["Comment remplir ma saison creuse ?", "Quel acompte demander et quand ?", "Comment travailler avec d'autres prestataires ?", "Mes prix sont-ils justes ?"],
    },
  },
  {
    id: "boulangerie",
    kind: "restaurant",
    label: "Boulangerie, pâtisserie, chocolaterie",
    emoji: "🥐",
    tab: "🥐 Recettes & coûts",
    guidance: {
      "*": "L'entreprise est une boulangerie, une pâtisserie ou un traiteur. Raisonne en coût de revient par pièce ou par portion, pertes et invendus, production du jour, commandes spéciales (gâteaux, buffets) et saisonnalité (fêtes).",
      compta: "Tiens les fiches techniques avec upsert_ingredient et upsert_recipe (portions = nombre de pièces produites) et utilise restaurant_costing pour le coût de revient : ne calcule jamais de tête.",
      marketing: "Produits du moment, commandes pour les fêtes, coulisses du fournil.",
    },
    examples: {
      compta: ["Calcule le coût de revient de mes viennoiseries et dis-moi lesquelles sont trop justes"],
      marketing: ["Prépare la campagne de commandes de bûches de Noël"],
    },
    assistant: {
      title: "Votre conseiller boulangerie",
      desc: "Coût des recettes, pertes, commandes spéciales et fêtes.",
      prompts: ["Lesquels de mes produits rapportent vraiment ?", "Comment réduire mes invendus ?", "Quel prix pour un gâteau d'anniversaire sur commande ?", "Comment préparer la saison des fêtes ?"],
    },
  },
  {
    id: "commerce",
    kind: "products",
    label: "Commerce, boutique physique",
    emoji: "🛍️",
    tab: "🛍️ Produits & marges",
    guidance: {
      "*": "L'entreprise est un commerce de détail avec boutique. Raisonne en marge par produit, rotation du stock, réassort, panier moyen, fréquentation et événements en boutique. Le site et les réseaux servent à faire venir en magasin.",
      compta: "Tiens la fiche de chaque produit avec upsert_product et analyse la rentabilité avec products_margins ; signale les stocks bas.",
      marketing: "Nouveautés, vitrines, événements en boutique, fiche Google et horaires à jour.",
    },
    examples: {
      compta: ["Quels produits faut-il réapprovisionner cette semaine ?", "Quels produits ont la plus faible marge ?"],
      marketing: ["Prépare l'annonce de notre soirée en boutique"],
    },
    assistant: {
      title: "Votre conseiller commerce",
      desc: "Marges, stock, panier moyen et fréquentation de la boutique.",
      prompts: ["Comment faire venir plus de monde en boutique ?", "Quels produits mettre en avant ?", "Comment augmenter mon panier moyen ?", "Faut-il vendre aussi en ligne ?"],
    },
  },
  {
    id: "hebergement",
    kind: null,
    label: "Hôtel, gîte, chambres d'hôtes",
    emoji: "🛏️",
    tab: null,
    guidance: {
      "*": "L'entreprise est un hébergement touristique. Raisonne en taux d'occupation, prix moyen par nuit, saisons, réservations directes plutôt que par les plateformes (commissions), avis des voyageurs et taxes de séjour éventuelles du pays.",
      marketing: "Photos, expériences locales, offres pour la basse saison, réponses aux avis voyageurs.",
      mail: "Réponses rapides et chaleureuses aux demandes de réservation et aux questions des voyageurs.",
    },
    examples: {
      mail: ["Prépare les réponses types aux demandes de réservation et aux questions fréquentes"],
      marketing: ["Crée une offre pour remplir la basse saison"],
    },
    assistant: {
      title: "Votre conseiller hébergement",
      desc: "Taux d'occupation, prix par saison, réservations directes et avis.",
      prompts: ["Comment avoir plus de réservations en direct ?", "Comment remplir la basse saison ?", "Quels prix selon la saison ?", "Comment répondre aux avis négatifs ?"],
    },
  },
  {
    id: "immobilier",
    kind: null,
    label: "Agence immobilière, courtier",
    emoji: "🏠",
    tab: null,
    guidance: {
      "*": "L'entreprise est une agence immobilière ou un courtier. Raisonne en mandats, estimations, annonces, suivi des acquéreurs et vendeurs, commissions et réglementation du pays. N'invente jamais de caractéristiques d'un bien.",
      marketing: "Annonces claires et attractives, sans exagération ; contenu sur le marché local.",
      prospection: "Recherche de nouveaux mandats et suivi des contacts acquéreurs avec relances.",
    },
    examples: {
      marketing: ["Rédige l'annonce de ce bien à partir de mes notes"],
      prospection: ["Prépare une séquence de relance pour les acquéreurs qui ont visité"],
    },
    assistant: {
      title: "Votre conseiller immobilier",
      desc: "Mandats, annonces, suivi des contacts et marché local.",
      prompts: ["Comment décrocher plus de mandats ?", "Écris une annonce qui donne envie", "Comment suivre mes acquéreurs sans en oublier ?", "Comment me démarquer des autres agences ?"],
    },
  },
  {
    id: "association",
    kind: null,
    label: "Association, club",
    emoji: "🤝",
    tab: null,
    guidance: {
      "*": "L'entreprise est une association ou un club. Raisonne en membres et cotisations, bénévoles, événements, subventions et dons, transparence envers les membres. Les règles fiscales des associations dépendent du pays : dis quoi vérifier.",
      documents: "Convocations, procès-verbaux d'assemblée, demandes de subvention, rapports d'activité.",
    },
    examples: {
      documents: ["Rédige la convocation à l'assemblée générale", "Prépare une demande de subvention pour notre projet"],
      marketing: ["Écris l'annonce de notre prochain événement"],
    },
    assistant: {
      title: "Votre conseiller association",
      desc: "Membres, bénévoles, événements, subventions et communication.",
      prompts: ["Comment trouver plus de bénévoles ?", "Où chercher des subventions ?", "Comment augmenter le nombre de membres ?", "Comment organiser notre prochain événement ?"],
    },
  },
];

export const SECTOR_BY_ID = Object.fromEntries(SECTORS.map((s) => [s.id, s])) as Record<SectorId, SectorInfo>;

/** Outils métier du secteur (coût des recettes, marges produits, tarifs de prestations). */
export const kindOf = (sector: SectorId): SectorKind => SECTOR_BY_ID[sector]?.kind ?? null;
