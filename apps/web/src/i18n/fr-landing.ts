/** Text of the public home page. Only promise what the product does today. */
export const landing = {
  metaTitle: "DentalFlow, l'agenda des cabinets dentaires",
  metaDescription:
    "Rendez-vous, réservation en ligne, rappels par e-mail et suivi des patients à rappeler, pour les cabinets dentaires.",
  nav: { features: "L'agenda", followUps: "Les suivis", patients: "Vos patients", questions: "Questions" },
  login: "Se connecter",
  signup: "Créer mon cabinet",
  hero: {
    title: "Un agenda bien rempli, des patients qui reviennent",
    text: "DentalFlow réunit les rendez-vous, la réservation en ligne, les rappels et les patients à rappeler de votre cabinet dentaire.",
    how: "Voir comment ça marche",
    sample: "Exemple avec des données fictives.",
  },
  agenda: {
    title: "Toute l'équipe voit la même journée",
    points: [
      { title: "Une colonne par dentiste", text: "Glissez un rendez-vous pour changer d'heure ou de praticien." },
      {
        title: "Jamais deux patients au même créneau",
        text: "Un créneau pris est bloqué partout, à l'accueil comme en ligne.",
      },
      {
        title: "Du fauteuil à l'accueil",
        text: "Confirmé, arrivé, en soins, terminé\u00a0: chacun sait où en est le patient.",
      },
      { title: "Le temps de préparer", text: "Chaque soin garde sa durée et sa pause pour nettoyer le fauteuil." },
    ],
  },
  followUps: {
    title: "«\u00a0Revenez dans deux semaines\u00a0» ne se perd plus",
    text: "Le dentiste demande un retour, l'accueil reçoit la tâche, et le patient repart avec une date.",
    steps: [
      { title: "Le dentiste crée le suivi", text: "Un motif, une date ou une période, depuis la fiche patient." },
      {
        title: "L'accueil appelle",
        text: "La liste du jour montre qui rappeler, et ce qui s'est dit la dernière fois.",
      },
      {
        title: "Le rendez-vous est pris",
        text: "Patient, soin et dentiste sont déjà remplis. Il reste à choisir l'heure.",
      },
    ],
    sample: {
      reason: "Contrôle après détartrage",
      period: "du 4 au 7 janv.",
      requestedBy: "Demandé par Dr Benali",
      note: "«\u00a0Rappeler après 17h\u00a0»",
      calls: "1 appel",
      booked: "Mercredi 6 janvier, 09:30",
      service: "Contrôle avec Dr Benali",
    },
  },
  patients: {
    title: "Vos patients réservent sans vous appeler",
    text: "Partagez l'adresse de votre page. Elle ne montre que les créneaux vraiment libres.",
    points: [
      { title: "Soin, dentiste, heure, coordonnées", text: "Quatre étapes sur le téléphone, sans créer de compte." },
      { title: "Un lien pour déplacer ou annuler", text: "Le créneau libéré redevient disponible aussitôt." },
      {
        title: "Rappels 24\u00a0h et 2\u00a0h avant",
        text: "Envoyés par e-mail aux patients qui ont laissé leur adresse.",
      },
    ],
  },
  questions: {
    title: "Avant de commencer",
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
        q: "Les patients doivent-ils créer un compte\u00a0?",
        a: "Non. Ils réservent avec leur nom et leur téléphone, puis gardent un lien personnel pour modifier leur rendez-vous.",
      },
      {
        q: "DentalFlow contient-il des dossiers médicaux\u00a0?",
        a: "Non. Il garde les coordonnées, les rendez-vous et des notes administratives. Le dossier clinique reste dans votre outil habituel.",
      },
      { q: "Dans quelle langue est l'interface\u00a0?", a: "En français. L'arabe est prévu ensuite." },
    ],
  },
  closing: {
    title: "Ouvrez votre agenda aujourd'hui",
    text: "Créez le cabinet, ajoutez vos dentistes et leurs horaires, puis partagez votre page de réservation.",
  },
} as const;
