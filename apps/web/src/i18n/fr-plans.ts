import type { AdminClinicsFilter, PlanFeature, PlanLimit, PlanState } from "@dentalflow/validation";

const s = (n: number) => (n > 1 ? "s" : "");

/** The plans: on the home page, in the clinic's settings and in the upgrade window. */
export const plans = {
  perMonth: "par mois",
  perYear: "par an",
  soon: "bientôt",
  allOf: (plan: string) => `Tout le plan ${plan}`,
  allOfAnd: (plan: string) => `Tout le plan ${plan}, et\u00a0:`,
  essentials: "L'essentiel du cabinet",
  includes: "Ce plan comprend\u00a0:",
  dentists: (max: number | null) =>
    max === null ? "Dentistes illimités" : max === 1 ? "1 dentiste" : `Jusqu'à ${max} dentistes`,
  /** One line per thing a plan brings, as in the list of a plan. */
  lines: {
    calendar: "Agenda sans doublon",
    patients: "Fiches patients et historique des visites",
    sideBySide: "Un agenda par dentiste, côte à côte",
    anyDentists: "Autant de dentistes que vous voulez",
    anyReceptionists: "Réceptionnistes illimités",
    receptionists: (max: number) => `${max} réceptionniste${s(max)}`,
    features: {
      ONLINE_BOOKING: "Réservation en ligne par lien et code QR",
      FOLLOW_UPS: "Liste des patients à rappeler",
      EMAIL_REMINDERS: "Rappels par e-mail 24\u00a0h et 2\u00a0h avant",
      WHATSAPP: "Rappels par WhatsApp",
      DENTIST_ACCOUNTS: "Un accès et des horaires pour chaque dentiste",
      STATISTICS: "Statistiques\u00a0: absences, heures chargées, taux de remplissage",
      FINANCE: "Finances\u00a0: valeur des visites par dentiste et par soin, montant perdu à cause des absences",
      CRM: "CRM\u00a0: demandes à traiter et patients à faire revenir",
      STOCK: "Stock\u00a0: quantités, péremption et commandes aux fournisseurs",
    } satisfies Record<PlanFeature, string>,
  },

  // The clinic's own plan
  title: "Votre plan",
  current: "Votre plan actuel",
  name: (plan: string) => `Plan ${plan}`,
  states: { TRIAL: "Essai", ACTIVE: "Actif", EXPIRED: "Terminé" } satisfies Record<PlanState, string>,
  trialUntil: (date: string) => `Essai gratuit jusqu'au ${date}.`,
  activeUntil: (date: string) => `Payé jusqu'au ${date}.`,
  activeNoEnd: "Sans date de fin.",
  trialOver: (date: string) => `Votre essai s'est terminé le ${date}.`,
  noTrial: "Votre cabinet attend l'activation de son plan.",
  paidOver: (date: string) => `Votre plan s'est terminé le ${date}.`,
  usedDentists: "Dentistes",
  usedReceptionists: "Réceptionnistes",
  used: (n: number, max: number | null) => (max === null ? `${n}, sans limite` : `${n} sur ${max}`),
  usedNote: "Les invitations en attente comptent.",
  compare: "Comparer les plans",
  switchTo: (plan: string) => `Passer au plan ${plan}`,
  ask: (plan: string) => `Demander le plan ${plan}`,
  subscribe: (plan: string) => `Garder le plan ${plan}`,
  asked: "Demande envoyée",
  askedText: (plan: string) => `Vous avez demandé le plan ${plan}. L'équipe DentalFlow vous répond bientôt.`,
  switched: (plan: string) => `Vous avez maintenant le plan ${plan}.`,
  trialSwitchNote: "Pendant l'essai, vous changez de plan librement et sans payer.",
  askNote: "L'équipe DentalFlow vous contacte pour le paiement, puis active le plan.",
  tooManyDentists: "Votre cabinet a trop de dentistes pour ce plan. Archivez-en d'abord.",
  ownerDecides: "Seul le propriétaire du cabinet peut changer de plan. Parlez-lui-en.",

  // Banner
  daysLeft: (days: number) =>
    days <= 1 ? "Votre essai gratuit se termine aujourd'hui." : `Votre essai gratuit se termine dans ${days} jours.`,
  readOnly: "Vous voyez toutes vos données, mais il faut un plan pour ajouter ou modifier.",
  choose: "Choisir un plan",
  seePlan: "Voir le plan",

  // Upgrade window
  upgrade: {
    see: "Voir les plans",
    locked: "Non compris dans votre plan",
    expiredTitle: "Il faut un plan pour continuer",
    features: {
      ONLINE_BOOKING: {
        title: "Ouvrez la réservation en ligne",
        text: "Vos patients choisissent eux-mêmes un créneau libre, à toute heure.",
      },
      FOLLOW_UPS: {
        title: "N'oubliez plus aucun patient à rappeler",
        text: "Le dentiste note qui doit revenir, l'accueil a sa liste d'appels chaque matin.",
      },
      EMAIL_REMINDERS: {
        title: "Envoyez des rappels par e-mail",
        text: "Chaque patient reçoit un rappel 24\u00a0h et 2\u00a0h avant son rendez-vous.",
      },
      WHATSAPP: {
        title: "Écrivez à vos patients sur WhatsApp",
        text: "Confirmations et rappels partent du numéro de votre cabinet.",
      },
      DENTIST_ACCOUNTS: {
        title: "Donnez un accès à chaque dentiste",
        text: "Chaque dentiste se connecte, voit son agenda et règle ses propres horaires.",
      },
      STATISTICS: {
        title: "Suivez l'activité de votre cabinet",
        text: "Absences, heures chargées et taux de remplissage, comparés à la période précédente.",
      },
      FINANCE: {
        title: "Voyez ce que rapportent vos visites",
        text: "La valeur des visites par dentiste et par soin, et ce que coûtent les absences.",
      },
      CRM: {
        title: "Ne perdez plus une seule demande",
        text: "Chaque personne qui appelle ou écrit est suivie jusqu'au rendez-vous, et les patients perdus de vue reviennent.",
      },
      STOCK: {
        title: "Sachez toujours ce qu'il reste au cabinet",
        text: "Les produits sortent du stock à chaque visite, et la commande au fournisseur est prête à envoyer.",
      },
    } satisfies Record<PlanFeature, { title: string; text: string }>,
    limits: {
      dentists: {
        title: "Ajoutez plus de dentistes",
        text: (max: number | null) => `Votre plan s'arrête à ${max ?? 0} dentiste${s(max ?? 0)}.`,
      },
      receptionists: {
        title: "Ajoutez plus de réceptionnistes",
        text: (max: number | null) => `Votre plan s'arrête à ${max ?? 0} réceptionniste${s(max ?? 0)}.`,
      },
    } satisfies Record<PlanLimit, { title: string; text: (max: number | null) => string }>,
    inPlan: (plan: string) => `Compris dans le plan ${plan}`,
    nowhere: "Aucun plan ne le propose pour l'instant.",
    later: "Plus tard",
  },

  // Sign up and people outside the clinic
  signupLabel: "Plan",
  signupOption: (plan: string, price: string) => `${plan}, ${price} par mois`,
  trial: (days: number) => `${days} jour${s(days)} gratuit${s(days)}, sans carte bancaire.`,
  signupNoTrial: "Vous pourrez ajouter vos données dès que votre plan est activé.",
  inviteBlocked: "Le cabinet ne peut pas ajouter de membre pour le moment. Prévenez son propriétaire.",
  bookingClosed: (clinic: string) =>
    `${clinic} ne prend pas de rendez-vous en ligne pour le moment. Appelez le cabinet.`,
  bookingClosedShort: "Ce cabinet ne prend pas de rendez-vous en ligne pour le moment. Appelez-le.",
};

/** DentalFlow's own administration, /admin. */
export const admin = {
  title: "Administration",
  back: "Retour au cabinet",
  tabs: { clinics: "Cabinets", plans: "Plans et essai" },
  clinicsSubtitle: "Le plan de chaque cabinet inscrit.",
  plansSubtitle: "Un changement s'applique tout de suite, sur la page d'accueil et dans chaque cabinet.",
  search: "Chercher un cabinet ou un e-mail",
  filters: {
    all: "Tous",
    requests: "Demandes",
    trial: "En essai",
    active: "Actifs",
    expired: "Terminés",
  } satisfies Record<AdminClinicsFilter, string>,
  empty: "Aucun cabinet ici.",
  columns: { clinic: "Cabinet", plan: "Plan", usage: "Utilisation", since: "Inscrit le", actions: "Actions" },
  noOwner: "Sans propriétaire",
  until: (date: string) => `jusqu'au ${date}`,
  endedOn: (date: string) => `depuis le ${date}`,
  noEnd: "sans fin",
  asks: (plan: string) => `Demande le plan ${plan}`,
  usage: (dentists: number, max: number | null, receptionists: number, patients: number) =>
    `${max === null ? dentists : `${dentists}/${max}`} dentiste${s(dentists)}, ${receptionists} accueil, ${patients} patient${s(patients)}`,
  overLimit: "Au-dessus de la limite du plan",
  manage: "Gérer",
  manageClinic: (name: string) => `Gérer ${name}`,
  previous: "Précédents",
  next: "Suivants",
  page: (page: number, pages: number) => `Page ${page} sur ${pages}`,
  dialog: {
    plan: "Plan",
    status: "État",
    trial: "Essai gratuit",
    active: "Abonnement",
    trialEnd: "Dernier jour de l'essai",
    paidEnd: "Payé jusqu'au",
    noEnd: "Laissez vide pour un plan sans date de fin.",
    endNote: "Après ce jour, le cabinet voit ses données mais ne peut plus rien changer.",
    addMonth: "1 mois",
    addYear: "1 an",
    clear: "Sans fin",
    endNeeded: "Un essai a besoin d'une date de fin.",
    save: "Enregistrer",
    unknown: "Ce cabinet n'existe plus.",
  },
  plan: {
    clinics: (n: number) => (n === 0 ? "Aucun cabinet" : `${n} cabinet${s(n)}`),
    name: "Nom",
    price: "Prix par mois (DA)",
    yearly: (price: string) => `${price} par an`,
    maxDentists: "Dentistes maximum",
    maxReceptionists: "Réceptionnistes maximum",
    unlimited: "Illimité",
    limitHint: "Vide\u00a0: sans limite",
    features: "Fonctions comprises",
    always: "L'agenda et les patients sont dans tous les plans.",
    save: "Enregistrer",
    saved: "Enregistré",
  },
  featureNames: {
    ONLINE_BOOKING: "Réservation en ligne",
    FOLLOW_UPS: "Suivis et liste d'appels",
    EMAIL_REMINDERS: "Rappels par e-mail",
    WHATSAPP: "WhatsApp",
    DENTIST_ACCOUNTS: "Accès et horaires par dentiste",
    STATISTICS: "Statistiques",
    FINANCE: "Finances",
    CRM: "CRM",
    STOCK: "Stock",
  } satisfies Record<PlanFeature, string>,
  settings: {
    title: "Essai gratuit et offre",
    trial: "Essai gratuit",
    trialHint: "Sans essai, un nouveau cabinet attend que vous activiez son plan.",
    days: "Durée de l'essai (jours)",
    daysHint: "Pour les prochaines inscriptions. Les essais en cours gardent leur date.",
    freeMonths: "Mois offerts pour un an payé",
    soon: "Afficher «\u00a0bientôt\u00a0» sur la page d'accueil",
    soonHint: "Les cabinets dont le plan comprend la fonction peuvent déjà l'utiliser.",
  },
};
