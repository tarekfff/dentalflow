/** Text of the public home page. Only promise what the product does today. */
export const landing = {
  metaTitle: "DentalFlow, l'agenda des cabinets dentaires",
  metaDescription:
    "Rendez-vous, réservation en ligne, rappels par e-mail et suivi des patients à rappeler, pour les cabinets dentaires.",
  nav: {
    agenda: "Agenda",
    booking: "Réservation",
    whatsapp: "WhatsApp",
    followUps: "Suivis",
    pricing: "Tarifs",
    questions: "Questions",
  },
  login: "Se connecter",
  /** Without a free trial, the buttons only offer to sign up. */
  signup: "Créer mon cabinet",
  startTrial: "Commencer mon essai gratuit",
  signupShort: "S'inscrire",
  startTrialShort: "Essai gratuit",
  /** « Un trou dans l'agenda » is a free slot, and a hole where a tooth is missing. */
  hero: {
    title: "Comblez les trous de votre agenda",
    text: "Réservation en ligne, rappels et liste d'appels pour les cabinets dentaires.",
    day: "Une journée au cabinet\u00a0: 32 quarts d'heure, autant que de dents.",
    booked: (patient: string, time: string) => `${patient} réserve à ${time}.`,
    left: (gaps: number) =>
      gaps === 1 ? "Il reste un trou, touchez-le." : `Il reste ${gaps} trous, touchez-les pour les combler.`,
    full: "Plus un seul trou. La journée est complète.",
    fill: (time: string) => `Combler le trou de ${time}`,
    scroll: "Faites défiler pour découvrir",
  },
  agenda: {
    title: "Toute la semaine sur un seul écran",
    text: "Chaque soin a sa couleur. L'accueil voit qui arrive, qui attend et où il reste de la place.",
    sample: "Exemple avec des données fictives.",
    month: "Janvier 2027",
    points: [
      { title: "Déplacez en un geste", text: "Glissez un rendez-vous vers une autre heure ou un autre dentiste." },
      { title: "Aucun doublon", text: "Un créneau pris est bloqué partout, à l'accueil comme en ligne." },
      { title: "Une durée par soin", text: "Avec une pause après, pour préparer le fauteuil." },
    ],
  },
  booking: {
    title: "Vos patients réservent sans appeler",
    text: "Partagez un lien. Ils choisissent le soin, le dentiste et l'heure depuis leur téléphone.",
    points: [
      "Seuls les créneaux libres s'affichent",
      "Aucun compte à créer",
      "Rappel par e-mail 24\u00a0h et 2\u00a0h avant",
      "Un lien pour déplacer ou annuler",
    ],
    phone: {
      clinic: "Cabinet El Djazair",
      service: "Détartrage",
      month: "janv",
      when: "mer. 6 janv. à 09:30",
      lock: { date: "Mardi 5 janvier", time: "9:30" },
      mail: {
        from: "DentalFlow",
        at: "maintenant",
        subject: "Rappel\u00a0: rendez-vous demain",
        text: "Bonjour Lina, nous vous rappelons votre rendez-vous de demain.",
      },
    },
  },
  /** The messages say what notification-messages.ts in the API sends. */
  whatsapp: {
    soon: "Bientôt disponible",
    title: "Vos patients sont prévenus sur WhatsApp",
    text: "Les messages partent seuls, du numéro de votre cabinet. L'accueil n'a rien à écrire.",
    pick: "Voir le message envoyé",
    moments: [
      { title: "Dès la réservation", text: "La confirmation, avec la date, le soin et le dentiste." },
      { title: "Si le rendez-vous change", text: "Le nouvel horaire, ou l'annulation." },
      { title: "24\u00a0h avant", text: "Le rappel de la veille, et comment prévenir d'un empêchement." },
      { title: "2\u00a0h avant", text: "Un dernier rappel, le jour même." },
    ],
    facts: ["Votre numéro, relié avec un code QR", "WhatsApp, e-mail ou les deux\u00a0: le patient choisit"],
    chat: {
      placeholder: "Message",
      clinic: "Cabinet El Djazair",
      hello: "Bonjour Lina,",
      service: "Détartrage",
      dentist: "Dr Benali",
      change: "Pour annuler ou déplacer\u00a0:",
      link: ".../rdv/x7Kq2m",
      messages: [
        {
          day: "Dimanche 3 janvier",
          sentAt: "18:42",
          intro: "Votre rendez-vous est bien enregistré.",
          when: "mercredi 6 janvier 2027 à 09:30",
        },
        {
          day: "Lundi 4 janvier",
          sentAt: "11:05",
          intro: "Votre rendez-vous a été déplacé. Voici le nouvel horaire.",
          when: "jeudi 7 janvier 2027 à 10:15",
        },
        {
          day: "Mercredi 6 janvier",
          sentAt: "10:15",
          intro: "Nous vous rappelons votre rendez-vous de demain.",
          when: "jeudi 7 janvier 2027 à 10:15",
        },
        {
          day: "Jeudi 7 janvier",
          sentAt: "08:15",
          intro: "Nous vous rappelons votre rendez-vous d'aujourd'hui.",
          when: "jeudi 7 janvier 2027 à 10:15",
        },
      ],
    },
  },
  followUps: {
    title: "La liste d'appels du jour est déjà prête",
    text: "Le dentiste note qui doit revenir, et quand. L'accueil ouvre la liste, appelle, garde une note et fixe le rendez-vous sans changer de page.",
    late: [
      {
        name: "Nadia Cherif",
        phone: "0555 01 02 03",
        due: "2027-01-02",
        reason: "Contrôle après détartrage",
        service: "Détartrage",
        status: "UNREACHABLE",
        calls: 1,
        note: "Rappeler après 17h",
      },
    ],
    today: [
      {
        name: "Omar Kaci",
        phone: "0555 04 05 06",
        due: "2027-01-04",
        reason: "Pose de la couronne",
        service: "Couronne",
        status: "PENDING",
      },
      {
        name: "Imane Ouali",
        phone: "0555 07 08 09",
        due: "2027-01-04",
        reason: "Contrôle des 6 mois",
        service: "Contrôle",
        status: "CONTACTED",
        calls: 2,
        note: "Confirme demain matin",
      },
      {
        name: "Riad Hamidi",
        phone: "0555 10 11 12",
        due: "2027-01-04",
        reason: "Suite du traitement de carie",
        service: "Plombage",
        status: "PENDING",
      },
    ],
    dialog: {
      name: "Omar Kaci",
      phone: "0555 04 05 06",
      reason: "Pose de la couronne",
      day: "Mercredi 6 janvier",
      slots: ["09:00", "10:15", "11:00", "14:30"],
      slot: "10:15",
    },
  },
  stats: {
    title: "Voyez ce que les absences vous coûtent",
    text: "DentalFlow compte les rendez-vous manqués, leur valeur et vos heures les plus chargées. Vous savez quoi changer.",
    sample: "Exemple avec des données fictives. Le contenu dépend du plan.",
    missed: { value: 64000, visits: "14" },
    fillRate: 0.78,
  },
  more: {
    title: "Et tout ce qu'il faut autour",
    items: [
      { title: "Fiches patients", text: "Coordonnées, visites passées et à venir, notes de l'accueil." },
      { title: "Un accès par personne", text: "Propriétaire, dentistes et accueil ont chacun leur compte." },
      { title: "Horaires par dentiste", text: "Ceux du cabinet, ou les siens s'ils sont différents." },
      { title: "Vos soins, vos tarifs", text: "Un prix, une durée et une icône pour chaque soin." },
      { title: "Historique complet", text: "Qui a créé, déplacé ou annulé chaque rendez-vous, et quand." },
      { title: "Sur tous vos écrans", text: "Ordinateur, tablette ou téléphone, sans rien installer." },
    ],
  },
  start: {
    title: "Prêt en trois étapes",
    text: "Faites-les dans l'ordre, une par une. Vos horaires et vos soins restent modifiables.",
    steps: [
      { title: "Créez votre cabinet", text: "Donnez son nom, votre e-mail et un mot de passe." },
      { title: "Ajoutez l'équipe", text: "Indiquez les horaires de chaque dentiste et la durée de vos soins." },
      {
        title: "Partagez votre page",
        text: "Envoyez le lien, ou affichez le code QR à l'accueil. Vos patients le scannent et réservent.",
      },
    ],
    form: {
      fields: [
        { label: "Nom du cabinet", value: "Cabinet El Djazair" },
        { label: "E-mail", value: "accueil@el-djazair.example" },
        { label: "Mot de passe", value: "••••••••••" },
      ],
    },
    team: [
      {
        name: "Dr Benali",
        color: "#2563eb",
        hours: "Dim. à jeu., 09:00 à 17:00",
        service: "Détartrage",
        minutes: 45,
      },
      {
        name: "Dr Saadi",
        color: "#db2777",
        hours: "Dim. à mer., 10:00 à 18:00",
        service: "Couronne",
        minutes: 60,
      },
    ],
    share: {
      link: ".../book/cabinet-el-djazair",
      scan: "Ou faites scanner le code",
      arrives: "Le rendez-vous arrive dans votre agenda.",
      visit: { patient: "Lina Meziane", service: "Détartrage", time: "09:30 - 10:15" },
    },
  },
  /** The plans themselves come from the API; their texts are in fr-plans.ts. */
  pricing: {
    title: "Un prix selon votre nombre de dentistes",
    text: "L'accueil ne compte pas\u00a0: ajoutez autant de réceptionnistes que vous voulez, dans tous les plans.",
    textLimited: "Dites-nous combien vous êtes, et voyez tout de suite le plan qu'il vous faut.",
    unavailable: "Les tarifs ne s'affichent pas pour le moment. Rechargez la page dans un instant.",
    count: "Combien de dentistes dans votre cabinet\u00a0?",
    dentists: (count: number, orMore: boolean) =>
      `${count} dentiste${count > 1 ? "s" : ""}${orMore ? " ou plus" : ""}`,
    match: (count: number, orMore: boolean, plan: string) =>
      `${count} dentiste${count > 1 ? "s" : ""}${orMore ? " ou plus" : ""}\u00a0: le plan ${plan} vous suffit.`,
    noMatch: "Aucun plan ne couvre autant de dentistes pour l'instant.",
    billing: "Paiement",
    monthly: "Par mois",
    yearly: "Par an",
    yearlyFree: (months: number) => `Par an, ${months} mois offert${months > 1 ? "s" : ""}`,
    orYearly: (price: string) => `ou ${price} par an`,
    insteadOf: (price: string) => `au lieu de ${price}`,
    try: (days: number) => `Essai gratuit de ${days} jour${days > 1 ? "s" : ""}`,
    tryPlan: (days: number, plan: string) => `Essai gratuit de ${days} jour${days > 1 ? "s" : ""} du plan ${plan}`,
    choose: "Choisir ce plan",
    choosePlan: (plan: string) => `Choisir le plan ${plan}`,
    see: "Voir ce plan",
    seePlan: (plan: string) => `Voir le plan ${plan}`,
  },
  questions: {
    title: "Questions fréquentes",
    items: [
      {
        q: "Faut-il installer un logiciel\u00a0?",
        a: "Non. DentalFlow s'ouvre dans le navigateur, sur ordinateur, tablette ou téléphone.",
      },
      {
        q: "Comment ajouter mon équipe\u00a0?",
        a: "Le propriétaire du cabinet invite les dentistes et les réceptionnistes par e-mail. Chacun a son propre accès.",
      },
      {
        q: "Quel numéro WhatsApp utiliser\u00a0?",
        a: "Un numéro réservé au cabinet, pas votre numéro personnel. DentalFlow passe par WhatsApp Web, et non par l'offre officielle de Meta\u00a0: WhatsApp peut bloquer un numéro qui envoie des messages automatiques.",
      },
      {
        q: "DentalFlow contient-il des dossiers médicaux\u00a0?",
        a: "Non. Il garde les coordonnées, les rendez-vous et des notes administratives. Le dossier clinique reste dans votre outil habituel.",
      },
      {
        q: "Dans quelle langue est l'interface\u00a0?",
        a: "En français. L'arabe est prévu ensuite.",
      },
    ],
  },
  closing: { title: "Ouvrez votre agenda aujourd'hui" },
} as const;
