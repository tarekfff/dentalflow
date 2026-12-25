import type { InteractionKind, LeadSource, LeadStage, LostReason, WinBackSegment } from "@dentalflow/validation";

const s = (n: number) => (n > 1 ? "s" : "");

/** The CRM: requests, patients to bring back, results. */
export const crm = {
  title: "CRM",
  subtitle: "Répondez à chaque demande et faites revenir vos patients.",
  tabs: { requests: "Demandes", winBack: "À faire revenir", results: "Résultats" },

  sources: {
    PHONE: "Téléphone",
    WHATSAPP: "WhatsApp",
    FACEBOOK: "Facebook",
    INSTAGRAM: "Instagram",
    REFERRAL: "Recommandation",
    WALK_IN: "Passage au cabinet",
    WEBSITE: "Site web",
    OTHER: "Autre",
  } satisfies Record<LeadSource, string>,
  /** Titles of the columns, then one request alone. */
  columns: {
    NEW: "Nouvelles",
    CONTACTED: "Contactées",
    BOOKED: "RDV pris",
    WON: "Venus",
    LOST: "Perdues",
  } satisfies Record<LeadStage, string>,
  stages: {
    NEW: "Nouvelle",
    CONTACTED: "Contactée",
    BOOKED: "RDV pris",
    WON: "Venu(e)",
    LOST: "Perdue",
  } satisfies Record<LeadStage, string>,
  columnHints: {
    NEW: "Personne n'a encore répondu.",
    CONTACTED: "Glissez ici une demande dès que vous avez répondu.",
    BOOKED: "Les demandes qui ont un rendez-vous.",
    WON: "Elles arrivent ici seules, quand la visite est terminée.",
  } satisfies Record<Exclude<LeadStage, "LOST">, string>,
  lostReasons: {
    PRICE: "Trop cher",
    NO_ANSWER: "Ne répond pas",
    ELSEWHERE: "Allé(e) ailleurs",
    NOT_INTERESTED: "Plus intéressé(e)",
    OTHER: "Autre raison",
  } satisfies Record<LostReason, string>,

  add: "Nouvelle demande",
  addSubtitle: "Quelqu'un veut un rendez-vous ou un prix ? Notez-le ici pour ne pas l'oublier.",
  edit: "Modifier la demande",
  phone: "Téléphone",
  firstName: "Prénom",
  lastName: "Nom (facultatif)",
  source: "D'où vient la demande ?",
  service: "Soin demandé (facultatif)",
  noService: "Pas encore précisé",
  note: "Note (facultatif)",
  notePlaceholder: "Demande le prix, préfère le matin…",
  noteHint: "Pas d'informations médicales.",
  nextCall: "Rappeler le (facultatif)",
  save: "Enregistrer",
  known: "Déjà patient",
  useRecord: "Utiliser cette fiche",
  linked: (name: string) => `Relié à la fiche de ${name}`,
  unlink: "Retirer",
  searchPlaceholder: "Nom, téléphone ou soin…",
  empty: "Aucune demande pour le moment. Notez ici chaque personne qui appelle ou écrit sans prendre rendez-vous.",
  noResults: "Aucune demande ne correspond à cette recherche.",
  emptyLost: "Aucune demande perdue.",
  showLost: "Voir les demandes perdues",
  showBoard: "Revenir au tableau",
  stage: "Étape",
  open: (name: string) => `Ouvrir la demande de ${name}`,
  move: (name: string) => `Déplacer la demande de ${name}`,
  moveTo: "Déplacer vers",
  received: (when: string) => `Reçue ${when}`,
  callToday: "À rappeler aujourd'hui",
  callLate: (date: string) => `À rappeler depuis le ${date}`,
  callOn: (date: string) => `À rappeler le ${date}`,
  attempts: (n: number) => `${n} essai${s(n)}`,
  visitOn: (when: string) => `RDV le ${when}`,
  call: "Appeler",
  whatsapp: "WhatsApp",
  book: "Prendre RDV",
  bookFrom: (name: string) => `Pour ${name}. La demande passe seule dans «\u00a0RDV pris\u00a0».`,
  bookLastName: "Nom de famille",
  bookLastNameHint: "Il manque pour créer sa fiche patient.",
  alreadyBooked: "Cette demande a déjà un rendez-vous.",

  // One request
  about: { service: "Soin demandé", note: "Note", reason: "Raison" },
  record: "Voir la fiche patient",
  lose: "Marquer comme perdue",
  loseTitle: "Pourquoi cette demande est-elle perdue ?",
  loseSubtitle: "La raison apparaît dans vos résultats.",
  reopen: "Rouvrir la demande",
  remove: "Supprimer la demande",
  removeTitle: "Supprimer cette demande ?",
  removeText: "Ses appels et ses notes sont supprimés aussi. La fiche patient et les rendez-vous restent.",
  removeConfirm: "Supprimer",
  logTitle: "Noter un contact",
  log: {
    CALL: "On s'est parlé",
    NO_ANSWER: "Pas de réponse",
    NOTE: "Simple note",
  },
  logNote: "Ce qui a été dit",
  logNotePlaceholder: "Réfléchit, rappeler jeudi…",
  logNext: "Rappeler",
  logNextOptions: { none: "Pas de rappel", tomorrow: "Demain", threeDays: "Dans 3 jours", week: "Dans 1 semaine" },
  logSave: "Noter",
  history: "Historique",
  interactions: {
    NOTE: "Note",
    CALL: "Appel",
    NO_ANSWER: "Appel sans réponse",
    WHATSAPP: "Message WhatsApp",
  } satisfies Record<InteractionKind, string>,
  createdBy: (name: string | null) => (name ? `Demande notée par ${name}` : "Demande notée"),
  loading: "Chargement…",
  gone: "Cette demande n'existe plus.",

  // WhatsApp message
  message: {
    title: (name: string) => `Écrire à ${name}`,
    subtitle: "Relisez le message, puis envoyez-le depuis WhatsApp.",
    label: "Message",
    open: "Ouvrir WhatsApp",
    note: "Le message est noté dans l'historique dès que vous ouvrez WhatsApp.",
    request: (name: string, clinic: string, service: string | null) =>
      `Bonjour ${name}, ici ${clinic}. Merci pour votre demande${service ? ` (${service})` : ""}. Quel jour vous arrange pour un rendez-vous ?`,
    MISSED: (name: string, clinic: string) =>
      `Bonjour ${name}, ici ${clinic}. Nous vous avons attendu à votre dernier rendez-vous. Voulez-vous choisir une autre date ?`,
    CANCELLED: (name: string, clinic: string) =>
      `Bonjour ${name}, ici ${clinic}. Votre rendez-vous a été annulé. Voulez-vous choisir une nouvelle date ?`,
    INACTIVE: (name: string, clinic: string) =>
      `Bonjour ${name}, ici ${clinic}. Cela fait plusieurs mois que nous ne vous avons pas vu. Voulez-vous prendre rendez-vous pour un contrôle ?`,
    link: (url: string) => `Vous pouvez aussi réserver en ligne : ${url}`,
  },

  // Patients to bring back
  segments: {
    MISSED: { title: "Absents", text: "Ils ne sont pas venus la dernière fois." },
    CANCELLED: { title: "Ont annulé", text: "Ils n'ont pas repris de rendez-vous." },
    INACTIVE: { title: "Plus revenus", text: "Pas vus depuis plusieurs mois." },
  } satisfies Record<WinBackSegment, { title: string; text: string }>,
  since: "Pas vus depuis",
  months: (n: number) => `${n} mois`,
  winBackEmpty: "Personne à faire revenir ici. Tous vos patients ont un rendez-vous ou sont déjà suivis.",
  winBackNote:
    "Un patient quitte cette liste dès qu'il a un rendez-vous ou un suivi. Après un appel ou un message, il revient au bout de 14 jours s'il n'a rien pris.",
  paused: (n: number) => (n === 1 ? "1 patient contacté récemment n'est pas affiché." : `${n} patients contactés récemment ne sont pas affichés.`),
  winBackColumns: { patient: "Patient", last: "Dernier rendez-vous", visits: "Visites", actions: "Actions" },
  visits: (n: number) => (n === 0 ? "jamais venu" : `${n} visite${s(n)}`),
  selectAll: "Tout sélectionner",
  select: (name: string) => `Sélectionner ${name}`,
  selected: (n: number) => `${n} patient${s(n)} sélectionné${s(n)}`,
  toFollowUps: "Ajouter aux suivis",
  clear: "Effacer",
  followUpReasons: {
    MISSED: "Absent au dernier rendez-vous",
    CANCELLED: "Rendez-vous annulé, à reprendre",
    INACTIVE: "Pas revenu depuis plusieurs mois",
  } satisfies Record<WinBackSegment, string>,
  added: (n: number) =>
    n === 1 ? "1 patient ajouté à la liste d'appels du jour." : `${n} patients ajoutés à la liste d'appels du jour.`,
  seeFollowUps: "Ouvrir les suivis",
  alreadyFollowed: "Ces patients sont déjà dans les suivis.",
  called: "Je l'ai appelé(e)",
  optOut: "Ne plus relancer",
  recall: "Peut être relancé",
  recallHint: "Désactivez si le patient ne veut plus d'appels ni de messages pour revenir.",
  more: (name: string) => `Plus d'actions pour ${name}`,

  // Results
  receivedCount: "Demandes reçues",
  answered: "Ont eu une réponse",
  booked: "Ont pris rendez-vous",
  came: "Sont venus",
  wonValue: "Valeur des demandes gagnées",
  wonValueHint: "Tarif des soins, visible seulement par le propriétaire.",
  journey: "Du premier contact à la visite",
  bySource: "D'où viennent vos patients",
  bySourceHint: "Demandes reçues, et combien sont venus.",
  sourceLine: (leads: number, won: number) =>
    `${leads} demande${s(leads)}, ${won} venu${s(won)}`,
  why: "Pourquoi des demandes sont perdues",
  noLost: "Aucune demande perdue sur cette période.",
  back: "Patients relancés",
  backText: (returned: number, called: number) =>
    called === 0
      ? "Aucun patient relancé sur cette période."
      : `${returned} sur ${called} ont repris rendez-vous.`,
  resultsEmpty: "Aucune demande sur cette période.",

  // On the patient page
  timeline: "Historique",
  timelineEmpty: "Rien pour le moment. Les visites, messages et appels apparaîtront ici.",
  addNote: "Noter un contact",
  addNoteSubtitle: (name: string) => `Un appel ou une note au sujet de ${name}.`,
  requestFrom: (source: string) => `Demande reçue (${source})`,
  visit: { COMPLETED: "Visite terminée", CANCELLED: "Rendez-vous annulé", NO_SHOW: "Absent au rendez-vous" },
  messages: {
    CONFIRMATION: "Confirmation envoyée",
    REMINDER_24H: "Rappel 24 h envoyé",
    REMINDER_2H: "Rappel 2 h envoyé",
    RESCHEDULED: "Changement d'horaire envoyé",
    CANCELLATION: "Annulation envoyée",
  } as Record<string, string>,
  messageSent: "Message envoyé",
  showAll: "Tout afficher",

  // On the overview
  toAnswer: (n: number) => (n === 1 ? "1 demande à traiter" : `${n} demandes à traiter`),
  toAnswerHint: "Nouvelles demandes et rappels du jour",
};
