// Tous les textes de l'interface, et la traduction des codes du moteur.
//
// Sections : Imports · Constantes · Fonctions exportées · Fonctions privées

// ─── Imports ───
import {
  formatMegapixels,
  type FileReject,
  type MediaKind,
  type MetadataKind,
  type Mode,
} from "@ashpaw/core";
import type { ViewStatus } from "../features/queue/view";

export const LOCALE = "fr";

// ─── Constantes ───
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
  modes: {
    label: "mode de compression",
    names: { quality: "qualité", balanced: "équilibré", performance: "performance" },
    descriptions: {
      quality: "presque aucune différence avec l'original",
      balanced: "le bon compromis pour un site web ou un partage",
      performance: "le plus léger, 1920 pixels au plus",
    },
  } satisfies { label: string } & Record<"names" | "descriptions", Record<Mode, string>>,
  compress: {
    title: "compresser",
    privacy: "tes fichiers restent sur ton appareil",
    counts: (total: number, done: number) =>
      `${plural(total, "fichier", "fichiers")} · ${plural(done, "terminé", "terminés")}`,
    clear: "tout effacer",
    downloadAll: "tout télécharger · .zip",
    archiveFailed: "l'archive n'a pas pu être créée. télécharge les fichiers un par un.",
    dropTitle: "glisse tes images ici",
    dropHint: (max: number) =>
      `ou clique pour les choisir · ctrl+v marche aussi · ${String(max)} fichiers maximum`,
    dropTitleTouch: "choisir des photos",
    dropHintTouch: (max: number) => `${String(max)} maximum`,
    choose: "choisir des fichiers",
    files: "fichiers",
    progress: (done: number, total: number) =>
      `${plural(done, "terminé", "terminés")} sur ${String(total)}`,
    download: (name: string) => `télécharger ${name}`,
    cancel: (name: string) => `annuler ${name}`,
    remove: (name: string) => `retirer ${name}`,
    gain: "gain",
    gainNote: "fichiers terminés",
    saved: "économisés",
    before: "avant",
    after: "après",
    whereTitle: "où vont tes fichiers",
    whereSubject: "images",
    whereText: "traitées ici, rien n'est envoyé",
    outdated: (count: number) =>
      count === 1
        ? "1 fichier est compressé dans un autre mode."
        : `${String(count)} fichiers sont compressés dans un autre mode.`,
    recompress: (mode: Mode) => `recompresser en ${fr.modes.names[mode]}`,
    tooManyFiles: (max: number) => `${String(max)} fichiers maximum. les autres sont ignorés.`,
    animationTitle: "animation perdue dans le navigateur",
    animationText: (names: readonly string[]) =>
      names.length === 1
        ? `${names[0] ?? ""} est animé. seule sa première image sera gardée.`
        : `${String(names.length)} gif sont animés. seule leur première image sera gardée.`,
    animationAccept: "continuer",
    animationRefuse: "ne pas les ajouter",
  },
  compare: {
    back: "retour à la liste",
    subtitle: (position: number, count: number) =>
      `comparer l'original et le résultat · ${String(position)} sur ${String(count)}`,
    previous: "fichier précédent",
    next: "fichier suivant",
    original: "original",
    slider: "séparation entre l'original et le résultat",
    zoom: "zoom",
    hint: "glisse le curseur · ← → au clavier · molette pour zoomer",
    hintZoomed: "glisse pour te déplacer · maj + flèches au clavier",
    hintTouch: "glisse le curseur · deux doigts pour zoomer",
    details: "détails",
    dimensions: "dimensions",
    weight: "poids",
    gain: "gain",
    mode: "mode",
    format: "format",
    removed: "métadonnées supprimées",
    nothingRemoved: "aucune métadonnée dans l'original",
    otherModes: "essayer un autre mode",
    current: "mode actuel",
    try: "essayer",
    tryMode: (mode: Mode) => `essayer ${fr.modes.names[mode]}`,
    pending: "calcul…",
    failed: "échec",
    onlyThisFile: "ne change que ce fichier.",
  },
  settings: {
    menu: "sections des réglages",
    groups: { general: "général", advanced: "avancé" },
    sections: {
      appearance: "apparence",
      compression: "compression",
      privacy: "confidentialité",
      reset: "réinitialiser",
    },
    theme: "thème",
    themeNote: "système suit le réglage de ton appareil.",
    themes: { system: "système", light: "clair", dark: "sombre" },
    defaultMode: "mode par défaut",
    defaultModeNote: "utilisé dans l'écran compresser, jusqu'à ce que tu en choisisses un autre.",
    heavier: "quand le résultat est plus lourd",
    keepOriginal: "garder l'original s'il est plus léger",
    keepOriginalNote:
      "évite de télécharger une version plus lourde quand l'image est déjà bien optimisée.",
    animations: "GIF animés",
    animationsNote: "le navigateur ne garde que la première image.",
    animationChoices: { ask: "demander à chaque fois", always: "toujours continuer" },
    privacyText:
      "tes images sont traitées sur ton appareil et ne sont jamais envoyées. seuls tes réglages, ton dernier mode et ton dernier écran sont gardés, dans ce navigateur. ni compte, ni cookie, ni statistique.",
    resetNote: "remet aussi le thème et oublie ton dernier mode. tes fichiers ne bougent pas.",
    reset: "rétablir les réglages par défaut",
  },
  updates: {
    empty: "aucune version publiée pour l'instant.",
    versions: "versions",
    previous: (version: string) => `version précédente, ${version}`,
    next: (version: string) => `version suivante, ${version}`,
    allChanges: "tous les changements",
  },
  toasts: { label: "messages", dismiss: "fermer" },
  placeholder: "cet écran arrive bientôt.",
} as const;

// ─── Fonctions exportées ───
export const statusToText = (status: ViewStatus): string => {
  switch (status) {
    case "waiting":
      return "en attente";
    case "running":
      return "compression…";
    case "done":
      return "terminé";
    case "kept-original":
      return "déjà optimisée, original conservé";
    case "failed":
      return "erreur";
    case "unsupported":
      return "non pris en charge";
  }
};

/** Ce qui s'est passé, et quoi faire. */
export function codeToMessage(error: FileReject): string {
  switch (error.kind) {
    case "refused-format":
      return error.format === "svg"
        ? "déjà vectoriel, rien à gagner"
        : "format vidéo trop ancien pour le navigateur";
    case "unknown-format":
      return "ce fichier n'est pas une image connue";
    case "no-decoder":
      return isVideo(error.format)
        ? "les vidéos ne sont pas encore prises en charge"
        : `ton navigateur ne sait pas lire le ${error.format.toUpperCase()}. convertis l'image en JPG, puis réessaie`;
    case "no-encoder":
      return "ton navigateur ne sait pas créer ce format. mets-le à jour, puis réessaie";
    case "unreadable":
      return "fichier abîmé ou incomplet. essaie avec une autre copie";
    case "crashed":
      return "la compression s'est arrêtée. ferme d'autres onglets, puis ajoute le fichier à nouveau";
    case "too-large":
      return `image trop grande pour ton appareil (${formatMegapixels(error.megapixels, LOCALE)} Mpx, maximum ${String(error.max)})`;
  }
}

const METADATA: Readonly<Record<MetadataKind, string>> = {
  location: "position GPS",
  device: "modèle de l'appareil",
  date: "date de prise de vue",
  author: "nom de l'auteur",
  "color-profile": "profil de couleur converti en sRGB",
};

export const metadataToText = (kind: MetadataKind): string => METADATA[kind];

// ─── Fonctions privées ───
function plural(count: number, one: string, many: string): string {
  return `${String(count)} ${count > 1 ? many : one}`;
}

const isVideo = (format: MediaKind): boolean => ["mp4", "mov", "webm", "mkv"].includes(format);
