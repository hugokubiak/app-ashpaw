// Les écrans du site, dans l'ordre d'affichage.
import type { IconName } from "../../shared/ui/icon";
import { fr } from "../../texts/fr";

export type Screen = {
  readonly path: string;
  readonly icon: IconName;
  readonly label: string;
};

export const TOOLS: readonly Screen[] = [
  { path: "/enregistrer", icon: "save", label: fr.navigation.save },
  { path: "/compresser", icon: "compress", label: fr.navigation.compress },
];

export const PAGES: readonly Screen[] = [
  { path: "/reglages", icon: "settings", label: fr.navigation.settings },
  { path: "/soutenir", icon: "support", label: fr.navigation.support },
  { path: "/nouveautes", icon: "updates", label: fr.navigation.updates },
  { path: "/a-propos", icon: "about", label: fr.navigation.about },
];

export const SCREENS: readonly Screen[] = [...TOOLS, ...PAGES];

export const HOME = "/compresser";
