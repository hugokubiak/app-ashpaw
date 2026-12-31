// Tous les textes de l'interface.
export const LOCALE = "fr";

export const fr = {
  appName: "Ashpaw",
  navigation: {
    label: "écrans",
    save: "enregistrer",
    compress: "compresser",
    settings: "réglages",
    support: "soutenir",
    updates: "nouveautés",
    about: "à propos",
  },
  compress: {
    tooManyFiles: (max: number) =>
      `${String(max)} fichiers maximum. les autres n'ont pas été ajoutés.`,
  },
  placeholder: "cet écran arrive bientôt.",
} as const;
