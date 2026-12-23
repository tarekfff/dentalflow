/** Text of the public home page. Only promise what the product does today. */
export const landing = {
  metaTitle: "DentalFlow, l'agenda des cabinets dentaires",
  metaDescription:
    "Rendez-vous, réservation en ligne, rappels par e-mail et suivi des patients à rappeler, pour les cabinets dentaires.",
  nav: { agenda: "Agenda", booking: "Réservation en ligne", followUps: "Suivis", pricing: "Tarifs", questions: "Questions" },
  login: "Se connecter",
  signup: "Créer mon cabinet",
  hero: {
    title: "L'agenda simple des cabinets dentaires",
    text: "Planifiez vos rendez-vous, laissez vos patients réserver en ligne et sachez toujours qui rappeler.",
    how: "Voir comment ça marche",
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
      when: "Mercredi 6 janvier",
      time: "09:30 - 10:15",
      service: "Détartrage",
      reminder: {
        from: "Rappel par e-mail",
        title: "Votre rendez-vous est demain à 09:30",
        text: "Dr Benali, Cabinet El Djazair",
      },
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
  pricing: {
    title: "Un prix selon votre nombre de dentistes",
    text: "L'accueil ne compte pas\u00a0: ajoutez autant de réceptionnistes que vous voulez, dans tous les plans.",
    count: "Combien de dentistes dans votre cabinet\u00a0?",
    dentists: (count: number, orMore: boolean) =>
      `${count} dentiste${count > 1 ? "s" : ""}${orMore ? " ou plus" : ""}`,
    match: (count: number, orMore: boolean, plan: string) =>
      `${count} dentiste${count > 1 ? "s" : ""}${orMore ? " ou plus" : ""}\u00a0: le plan ${plan} vous suffit.`,
    billing: "Paiement",
    monthly: "Par mois",
    yearly: "Par an, 2 mois offerts",
    perMonth: "par mois",
    perYear: "par an",
    orYearly: (price: string) => `ou ${price} par an`,
    insteadOf: (price: string) => `au lieu de ${price}`,
    try: "Essayer 30 jours",
    tryPlan: (plan: string) => `Essayer 30 jours le plan ${plan}`,
    see: "Voir ce plan",
    seePlan: (plan: string) => `Voir le plan ${plan}`,
    soon: "bientôt",
    trial: "30 jours gratuits, sans carte bancaire.",
    plans: [
      {
        name: "Solo",
        size: "1 dentiste",
        intro: "L'essentiel du cabinet",
        features: [
          "Agenda sans doublon",
          "Réservation en ligne par lien et code QR",
          "Fiches patients et historique des visites",
          "Liste des patients à rappeler",
          "Rappels par e-mail 24\u00a0h et 2\u00a0h avant",
        ],
        soon: "Rappels par WhatsApp",
      },
      {
        name: "Cabinet",
        size: "Jusqu'à 3 dentistes",
        intro: "Tout le plan Solo, et\u00a0:",
        features: [
          "Un agenda par dentiste, côte à côte",
          "Un accès et des horaires pour chaque dentiste",
          "Statistiques\u00a0: absences, heures chargées, taux de remplissage",
        ],
      },
      {
        name: "Clinique",
        size: "Dentistes illimités",
        intro: "Tout le plan Cabinet, et\u00a0:",
        features: [
          "Autant de dentistes que vous voulez",
          "Valeur des visites par dentiste et par soin",
          "Montant perdu à cause des absences",
        ],
      },
    ],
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
