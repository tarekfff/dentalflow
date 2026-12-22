/** Text of the public home page. Only promise what the product does today. */
export const landing = {
  metaTitle: "DentalFlow, l'agenda des cabinets dentaires",
  metaDescription:
    "Rendez-vous, réservation en ligne, rappels par e-mail et suivi des patients à rappeler, pour les cabinets dentaires.",
  nav: { agenda: "Agenda", booking: "Réservation en ligne", followUps: "Suivis", questions: "Questions" },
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
    title: "Aucun patient à revoir n'est oublié",
    text: "Le dentiste demande un retour. L'accueil sait qui rappeler aujourd'hui, et fixe la date.",
    points: [
      "Une liste d'appels prête chaque matin",
      "Une note après chaque appel",
      "Le rendez-vous pris depuis la liste",
    ],
    sampleTitle: "À rappeler aujourd'hui",
    sampleHint: "2 patients attendent votre appel",
    sample: [
      { name: "Nadia Cherif", reason: "Contrôle après détartrage", status: "PENDING", due: "overdue" },
      { name: "Omar Kaci", reason: "Pose de la couronne", status: "PENDING", due: "dueToday" },
      { name: "Imane Ouali", reason: "Contrôle des 6 mois", status: "BOOKED", due: null },
    ],
  },
  start: {
    title: "Prêt en trois étapes",
    text: "Faites-les dans l'ordre, une par une. Vos horaires et vos soins restent modifiables.",
    steps: [
      { title: "Créez votre cabinet", text: "Donnez son nom, votre e-mail et un mot de passe." },
      { title: "Ajoutez l'équipe", text: "Indiquez les horaires de chaque dentiste et la durée de vos soins." },
      { title: "Partagez le lien", text: "Envoyez-le à vos patients. Leurs rendez-vous arrivent dans votre agenda." },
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
        service: "Détartrage, 45\u00a0min",
      },
      {
        name: "Dr Saadi",
        color: "#db2777",
        hours: "Dim. à mer., 10:00 à 18:00",
        service: "Couronne, 60\u00a0min",
      },
    ],
    share: {
      link: ".../book/cabinet-el-djazair",
      visit: "Lina Meziane",
      when: "Mercredi à 09:30, détartrage",
    },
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
