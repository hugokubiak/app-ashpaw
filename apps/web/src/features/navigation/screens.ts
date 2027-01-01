// Les écrans du site, dans l'ordre d'affichage, et leurs adresses.
import type { IconName } from "../../shared/ui/icon";
import { fr } from "../../texts/fr";

/** Seul endroit où ces adresses sont écrites. */
export const PATHS = {
  save: "/enregistrer",
  compress: "/compresser",
  settings: "/reglages",
  support: "/soutenir",
  updates: "/nouveautes",
  about: "/a-propos",
} as const;

export type Screen = {
  readonly path: string;
  readonly icon: IconName;
  readonly label: string;
};

export const TOOLS: readonly Screen[] = [
  { path: PATHS.save, icon: "save", label: fr.navigation.save },
  { path: PATHS.compress, icon: "compress", label: fr.navigation.compress },
];

export const PAGES: readonly Screen[] = [
  { path: PATHS.settings, icon: "settings", label: fr.navigation.settings },
  { path: PATHS.support, icon: "support", label: fr.navigation.support },
  { path: PATHS.updates, icon: "updates", label: fr.navigation.updates },
  { path: PATHS.about, icon: "about", label: fr.navigation.about },
];

export const SCREENS: readonly Screen[] = [...TOOLS, ...PAGES];

export const HOME = PATHS.compress;
